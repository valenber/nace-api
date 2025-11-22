import {
  Controller,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type {
  Response as ExpressResponse,
  Request as ExpressRequest,
} from 'express';
import { LocalAuthGuard } from './local-auth.guard';
import { JwtAuthGuard } from './jwt-auth.guard';
import { AuthService } from './auth.service';
import { cookieMaxAge, COOKIE_NAMES } from './constants';

const { ACCESS_TOKEN, REFRESH_TOKEN } = COOKIE_NAMES;

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('login')
  @HttpCode(200)
  @UseGuards(LocalAuthGuard)
  @Throttle({
    default: {
      limit: parseInt(process.env.THROTTLE_LOGIN_LIMIT ?? '5', 10),
      ttl: parseInt(process.env.THROTTLE_TTL ?? '60000', 10),
    },
  })
  login(
    @Req() req: ExpressRequest,
    @Res({ passthrough: true }) res: ExpressResponse,
  ) {
    const tokens = this.authService.login(
      req.user as { id: number; username: string },
    );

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
      throw new UnauthorizedException('Refresh token not found');
    }

    const payload = this.authService.validateRefreshToken(refreshToken);

    const tokens = this.authService.login({
      id: payload.sub,
      username: payload.username,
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

    return { message: 'Tokens refreshed' };
  }

  @Post('logout')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  logout(@Res({ passthrough: true }) res: ExpressResponse) {
    res.clearCookie(ACCESS_TOKEN);
    res.clearCookie(REFRESH_TOKEN);
    return { message: 'Logout successful' };
  }
}
