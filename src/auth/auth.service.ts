import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { UserCredential } from './entities/user-credential.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { LogoutDto } from './dto/logout.dto';

function sha256(input: string) {
  return createHash('sha256').update(input).digest('hex');
}

function parseExpiresInSeconds(expiresIn: string): number {
  // aceita "15m", "30d", "3600"
  if (/^\d+$/.test(expiresIn)) return Number(expiresIn);
  const m = expiresIn.match(/^(\d+)([smhd])$/);
  if (!m) throw new Error(`Invalid expiresIn: ${expiresIn}`);
  const n = Number(m[1]);
  const unit = m[2];
  const mult = unit === 's' ? 1 : unit === 'm' ? 60 : unit === 'h' ? 3600 : 86400;
  return n * mult;
}

@Injectable()
export class AuthService {
  private accessSecret = process.env.JWT_ACCESS_SECRET || 'dev_access_secret';
  private refreshSecret = process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret';
  private accessExp = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
  private refreshExp = process.env.JWT_REFRESH_EXPIRES_IN || '30d';
  private saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS || 10);

  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly dataSource: DataSource,
    @InjectRepository(UserCredential)
    private readonly credsRepo: Repository<UserCredential>,
    @InjectRepository(RefreshToken)
    private readonly refreshRepo: Repository<RefreshToken>,
  ) {}

  async register(dto: RegisterDto) {
    // simples: cria user + credencial numa transação
    const qr = this.dataSource.createQueryRunner();
    await qr.connect();
    await qr.startTransaction();
    try {
      const user = await this.users.createUser(qr.manager, {
        name: dto.name,
        email: dto.email,
      });

      const existsCred = await qr.manager.getRepository(UserCredential).findOne({ where: { userId: user.id } });
      if (existsCred) throw new BadRequestException('Credential already exists');

      const passwordHash = await bcrypt.hash(dto.password, this.saltRounds);
      await qr.manager.getRepository(UserCredential).save({ userId: user.id, passwordHash });

      await qr.commitTransaction();
      return { id: user.id, name: user.name, email: user.email };
    } catch (e) {
      await qr.rollbackTransaction();
      throw e;
    } finally {
      await qr.release();
    }
  }

  async login(dto: LoginDto) {
    const user = await this.users.findByEmail(dto.email);
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const cred = await this.credsRepo.findOne({ where: { userId: user.id } });
    if (!cred) throw new UnauthorizedException('Invalid credentials');

    const ok = await bcrypt.compare(dto.password, cred.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');

    return this.issueTokens(user.id);
  }

  async refresh(dto: RefreshDto) {
    const tokenHash = sha256(dto.refreshToken);

    // valida assinatura do refresh token
    let payload: any;
    try {
      payload = await this.jwt.verifyAsync(dto.refreshToken, { secret: this.refreshSecret });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const dbToken = await this.refreshRepo.findOne({ where: { tokenHash } });
    if (!dbToken) throw new UnauthorizedException('Invalid refresh token');
    if (dbToken.revokedAt) throw new UnauthorizedException('Refresh token revoked');
    if (dbToken.expiresAt.getTime() <= Date.now()) throw new UnauthorizedException('Refresh token expired');

    // rotação: revoga o antigo e emite um novo par
    dbToken.revokedAt = new Date();
    await this.refreshRepo.save(dbToken);

    return this.issueTokens(payload.sub);
  }

  async logout(dto: LogoutDto) {
    const tokenHash = sha256(dto.refreshToken);
    const dbToken = await this.refreshRepo.findOne({ where: { tokenHash } });
    if (!dbToken) return { ok: true }; // idempotente
    if (!dbToken.revokedAt) {
      dbToken.revokedAt = new Date();
      await this.refreshRepo.save(dbToken);
    }
    return { ok: true };
  }

  private async issueTokens(userId: number) {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, typ: 'access' },
      { secret: this.accessSecret, expiresIn: this.accessExp } as any,
    );

    // refresh token "aleatório" assinado (junta random + jwt)
    const nonce = randomBytes(16).toString('hex');
    const refreshToken = await this.jwt.signAsync(
      { sub: userId, typ: 'refresh', nonce },
      { secret: this.refreshSecret, expiresIn: this.refreshExp } as any,
    );

    const refreshTtlSeconds = parseExpiresInSeconds(this.refreshExp);
    const expiresAt = new Date(Date.now() + refreshTtlSeconds * 1000);

    await this.refreshRepo.save({
      userId,
      tokenHash: sha256(refreshToken),
      expiresAt,
      revokedAt: null,
    });

    return { accessToken, refreshToken };
  }
}