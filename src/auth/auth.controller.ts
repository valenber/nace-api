import {
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle, SkipThrottle } from '@nestjs/throttler';
import type {
  Response as ExpressResponse,
  Request as ExpressRequest,
} from 'express';
import { LocalAuthGuard } from './local-auth.guard';
import { JwtAuthGuard } from './jwt-auth.guard';
import { AuthService } from './auth.service';
import { cookieMaxAge, COOKIE_NAMES } from './constants';
import { securityLogger } from '../logger/logger.config';
import { User } from 'src/user/user.entity';
import { LoginDto, RegisterDto, SetPasswordDto } from './dto';
import { UserService } from '../user/user.service';
import { EmailService } from '../email/email.service';
import { EmailThrottlerGuard } from '../email/guards/email-throttler.guard';
import { hashEmail } from '../email/utils/email-hash.util';
import { HibpService } from './hibp.service';
import { PasswordService } from './password.service';

const { ACCESS_TOKEN, REFRESH_TOKEN } = COOKIE_NAMES;

interface AuthedRequest extends ExpressRequest {
  user: Omit<User, 'passwordHash'>;
}

function isErrorWithCode(error: unknown): error is { code: string } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
  );
}

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private userService: UserService,
    private emailService: EmailService,
    private passwordService: PasswordService,
    private hibpService: HibpService,
  ) {}

  @Post('register')
  @HttpCode(200)
  @SkipThrottle({ default: true })
  @Throttle({ register: { limit: 3, ttl: 3600000 } })
  @UseGuards(EmailThrottlerGuard)
  async register(@Body() registerDto: RegisterDto, @Req() req: ExpressRequest) {
    const token = this.authService.generateRegistrationToken(registerDto.email);

    await this.emailService.sendRegistrationEmail(registerDto.email, token);

    securityLogger.info({
      event: 'registration_requested',
      email_hash: hashEmail(registerDto.email),
      ip: req.ip,
    });

    // always return success (prevents email enumeration)
    return { message: 'Registration email sent' };
  }

  @Post('set-password')
  @HttpCode(200)
  @Throttle({ default: { limit: 3, ttl: 3600000 } })
  async setPassword(
    @Body() setPasswordDto: SetPasswordDto,
    @Req() req: ExpressRequest,
  ) {
    let email: string;

    try {
      email = this.authService.validateRegistrationToken(setPasswordDto.token);
    } catch {
      securityLogger.warn({
        event: 'set_password_failed',
        reason: 'invalid_token',
        ip: req.ip,
      });
      throw new UnauthorizedException('Invalid or expired registration token');
    }

    const existingUser = await this.userService.findOne(email);
    if (existingUser) {
      securityLogger.warn({
        event: 'set_password_failed',
        reason: 'user_already_exists',
        email_hash: hashEmail(email),
        ip: req.ip,
      });
      throw new UnauthorizedException('Invalid or expired registration token');
    }

    await this.hibpService.checkPassword(setPasswordDto.password);

    const passwordHash = await this.passwordService.hash(
      setPasswordDto.password,
    );

    try {
      await this.userService.create(email, passwordHash);
    } catch (error) {
      if (isErrorWithCode(error) && error.code === '23505') {
        // PostgreSQL unique violation
        securityLogger.warn({
          event: 'set_password_failed',
          reason: 'duplicate_email_race_condition',
          email_hash: hashEmail(email),
          ip: req.ip,
        });
        throw new UnauthorizedException(
          'Invalid or expired registration token',
        );
      }
      throw error;
    }

    securityLogger.info({
      event: 'account_created',
      email_hash: hashEmail(email),
      ip: req.ip,
    });

    return { message: 'Account created successfully' };
  }

  @Post('login')
  @HttpCode(200)
  @UseGuards(LocalAuthGuard)
  @Throttle({
    default: {
      limit: parseInt(process.env.THROTTLE_LOGIN_LIMIT ?? '5', 10),
      ttl: parseInt(process.env.THROTTLE_TTL ?? '60000', 10),
    },
  })
  async login(
    @Body() _loginDto: LoginDto, // Validates email and password before LocalAuthGuard
    @Req() req: AuthedRequest,
    @Res({ passthrough: true }) res: ExpressResponse,
  ) {
    const user = req.user;
    const tokens = this.authService.login(user);

    res.cookie(ACCESS_TOKEN, tokens.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: cookieMaxAge.accessToken,
    });

    res.cookie(REFRESH_TOKEN, tokens.refresh_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: cookieMaxAge.refreshToken,
    });

    // Update lastLoginAt timestamp
    await this.userService.updateLastLoginAt(user.id);

    securityLogger.info({
      event: 'login_success',
      userId: user.id,
      ip: req.ip,
    });

    return { message: 'Login successful' };
  }

  @Post('refresh')
  @HttpCode(200)
  @Throttle({
    default: {
      limit: parseInt(process.env.THROTTLE_REFRESH_LIMIT ?? '10', 10),
      ttl: parseInt(process.env.THROTTLE_TTL ?? '60000', 10),
    },
  })
  refresh(
    @Req() req: ExpressRequest,
    @Res({ passthrough: true }) res: ExpressResponse,
  ) {
    const refreshToken: unknown = req.cookies?.[REFRESH_TOKEN];

    if (typeof refreshToken !== 'string') {
      securityLogger.warn({
        event: 'token_refresh_failed',
        reason: 'missing_refresh_token',
        ip: req.ip,
      });
      throw new UnauthorizedException('Refresh token not found');
    }

    const payload = this.authService.validateRefreshToken(refreshToken);

    const tokens = this.authService.login({
      id: payload.sub,
      email: payload.email,
    });

    res.cookie(ACCESS_TOKEN, tokens.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: cookieMaxAge.accessToken,
    });

    res.cookie(REFRESH_TOKEN, tokens.refresh_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: cookieMaxAge.refreshToken,
    });

    securityLogger.info({
      event: 'token_refreshed',
      userId: payload.sub,
      ip: req.ip,
    });

    return { message: 'Tokens refreshed' };
  }

  @Post('logout')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  logout(
    @Req() req: AuthedRequest,
    @Res({ passthrough: true }) res: ExpressResponse,
  ) {
    const user = req.user;

    res.clearCookie(ACCESS_TOKEN);
    res.clearCookie(REFRESH_TOKEN);

    securityLogger.info({
      event: 'logout',
      userId: user.id,
      ip: req.ip,
    });

    return { message: 'Logout successful' };
  }
}
