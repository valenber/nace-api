import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { LocalStrategy } from './local.strategy';
import { JwtStrategy } from './jwt.strategy';
import { PasswordService } from './password.service';
import { HibpService } from './hibp.service';
import { TurnstileService } from './turnstile.service';
import { UserModule } from '../user/user.module';
import { jwtConstants } from './constants';

@Module({
  imports: [
    PassportModule,
    UserModule,
    JwtModule.register({
      secret: jwtConstants.secret,
      signOptions: {
        expiresIn: jwtConstants.accessTokenExpiry,
        algorithm: 'HS256', // Explicitly set algorithm to prevent algorithm substitution attacks
        issuer: 'nace-api',
        audience: 'nace-api-users',
      },
      verifyOptions: {
        algorithms: ['HS256'], // Only allow HS256, reject other algorithms
        issuer: 'nace-api',
        audience: 'nace-api-users',
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    LocalStrategy,
    JwtStrategy,
    PasswordService,
    HibpService,
    TurnstileService,
  ],
})
export class AuthModule {}
