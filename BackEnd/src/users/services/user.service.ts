// src/users/services/user.service.ts

import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { isValidObjectId } from 'mongoose';
import { UsersRepository } from '../repositories/user.repository';
import { CreateUser, OAuthUser, UpdateUser } from '../validations/users.zod';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import {
  IUser,
  UserRoleType,
  UserRule,
} from '../schemas/models/user.interface';
import { MailService } from '../../shared/services/mail.service';
import {
  AltaireOrgRole,
  UserPlanType,
  resolveAltaireRoleByEmail,
} from '../../shared/utils/org-role.util';

function mapRoleToUserRule(role: AltaireOrgRole): UserRule {
  switch (role) {
    case 'OWNER':
    case 'ADMIN':
      return UserRule.Admin;
    case 'CLIENT':
      return UserRule.Client;
    case 'EXTERNAL':
      return UserRule.External;
    case 'MEMBER':
    default:
      return UserRule.Organization;
  }
}

@Injectable()
export class UsersService {
  constructor(
    private readonly userRepository: UsersRepository,
    private readonly mailService: MailService,
  ) {}

  async findOne(email: string): Promise<IUser | undefined> {
    return this.userRepository.findOneByEmail(email.trim().toLowerCase());
  }

  async createUser(user: CreateUser) {
    const normalizedEmail = user.email.trim().toLowerCase();
    const existing = await this.userRepository.findOneByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictException('Este e-mail já está em uso.');
    }

    const orgRole = resolveAltaireRoleByEmail(normalizedEmail, user.role);
    const isAdmin = orgRole === 'OWNER' || orgRole === 'ADMIN';
    const hashedPassword = await bcrypt.hash(user.password, 10);
    const validFunctionId =
      user.functionId && /^[a-f\d]{24}$/i.test(String(user.functionId))
        ? String(user.functionId)
        : null;
    try {
      const created = await this.userRepository.createUser({
        ...user,
        email: normalizedEmail,
        password: hashedPassword,
        authProvider: 'local',
        isAdmin,
        role: orgRole as UserRoleType,
        plan: 'FREE',
        preRegistered: false,
        rule: mapRoleToUserRule(orgRole),
        allowedProjects: user.allowedProjects || [],
        permissions: user.permissions || [],
        invitedBy: user.invitedBy,
        functionId: validFunctionId,
      } as Partial<IUser>);
      const { password: _, ...safeUser } = created;
      return {
        ...safeUser,
        plan: safeUser.plan || 'FREE',
        role: orgRole.toLowerCase(),
      };
    } catch (e: any) {
      console.error('Erro ao criar usuário:', e);
      if (e.code === 11000) {
        throw new ConflictException('Este e-mail já está em uso.');
      }
      throw new InternalServerErrorException('Erro ao criar usuário');
    }
  }

  async createPreRegisteredUser(input: {
    name: string;
    email: string;
    password?: string;
    role: UserRoleType;
    allowedProjects?: string[];
    permissions?: string[];
    invitedBy?: string;
    functionId?: string | null;
  }) {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.userRepository.findOneByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictException('Este e-mail já está em uso.');
    }

    const orgRole = resolveAltaireRoleByEmail(normalizedEmail, input.role);
    const isAdmin = orgRole === 'OWNER' || orgRole === 'ADMIN';
    const hashedPassword =
      input.password && input.password.trim().length > 0
        ? await bcrypt.hash(input.password.trim(), 10)
        : undefined;
    const validFunctionId =
      input.functionId && /^[a-f\d]{24}$/i.test(String(input.functionId))
        ? String(input.functionId)
        : null;

    try {
      const created = await this.userRepository.createUser({
        name: input.name.trim(),
        email: normalizedEmail,
        ...(hashedPassword ? { password: hashedPassword } : {}),
        authProvider: 'local',
        isAdmin,
        role: orgRole as UserRoleType,
        plan: 'FREE',
        preRegistered: true,
        rule: mapRoleToUserRule(orgRole),
        allowedProjects: input.allowedProjects || [],
        permissions: input.permissions || [],
        invitedBy: input.invitedBy,
        functionId: validFunctionId,
      } as Partial<IUser>);
      const { password: _, ...safeUser } = created;
      return {
        ...safeUser,
        plan: safeUser.plan || 'FREE',
        role: orgRole.toLowerCase(),
      };
    } catch (e: any) {
      console.error('Erro ao pré-cadastrar usuário:', e);
      if (e.code === 11000) {
        throw new ConflictException('Este e-mail já está em uso.');
      }
      throw new InternalServerErrorException('Erro ao pré-cadastrar usuário');
    }
  }

  async validateCredentials(email: string, password: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.userRepository.findOneByEmail(normalizedEmail);

    if (!user) {
      throw new UnauthorizedException('E-mail ou senha incorretos.');
    }

    if (!user.password) {
      if (user.preRegistered) {
        throw new UnauthorizedException(
          'Esta conta foi pré-cadastrada sem senha. Conclua seu cadastro na aba "Criar conta" ou entre com o Google usando este e-mail.',
        );
      }
      throw new UnauthorizedException(
        'Esta conta foi criada com o Google. Use o botão "Entrar com o Google" ou redefina sua senha.',
      );
    }

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      throw new UnauthorizedException('E-mail ou senha incorretos.');
    }

    const orgRole = resolveAltaireRoleByEmail(normalizedEmail, user.role);
    const isAdmin = orgRole === 'OWNER' || orgRole === 'ADMIN';
    const { password: _, ...safeUser } = user;
    return {
      ...safeUser,
      plan: user.plan || 'FREE',
      isAdmin,
      role: orgRole.toLowerCase(),
    };
  }

  async upsertOAuthUser(data: OAuthUser) {
    const normalizedEmail = data.email.trim().toLowerCase();
    const existing = await this.userRepository.findOneByEmail(normalizedEmail);
    const orgRole = resolveAltaireRoleByEmail(normalizedEmail, existing?.role);
    const isAdmin = orgRole === 'OWNER' || orgRole === 'ADMIN';

    if (existing) {
      const userId = String(existing._id || existing.id);
      const shouldUpdate =
        (data.googleId && existing.googleId !== data.googleId) ||
        (data.avatarUrl && !existing.avatarUrl) ||
        existing.isAdmin !== isAdmin ||
        existing.role !== orgRole ||
        Boolean(existing.preRegistered);

      if (shouldUpdate) {
        const updated = await this.userRepository.updateUser(userId, {
          googleId: data.googleId || existing.googleId,
          avatarUrl: existing.avatarUrl || data.avatarUrl,
          isAdmin,
          role: orgRole as UserRoleType,
          rule: mapRoleToUserRule(orgRole),
          ...(existing.preRegistered ? { preRegistered: false } : {}),
        });
        if (updated) {
          return {
            ...updated,
            plan: updated.plan || existing.plan || 'FREE',
            isAdmin,
            role: orgRole.toLowerCase(),
          };
        }
      }

      const { password: _, ...safeExisting } = existing;
      return {
        ...safeExisting,
        plan: existing.plan || 'FREE',
        isAdmin,
        role: orgRole.toLowerCase(),
      };
    }

    try {
      const created = await this.userRepository.createUser({
        email: normalizedEmail,
        name: data.name.trim(),
        googleId: data.googleId,
        avatarUrl: data.avatarUrl,
        authProvider: 'google',
        isAdmin,
        role: orgRole as UserRoleType,
        plan: 'FREE',
        preRegistered: false,
        rule: mapRoleToUserRule(orgRole),
        allowedProjects: [],
        permissions: [],
      } as Partial<IUser>);
      const { password: _, ...safeCreated } = created;
      return {
        ...safeCreated,
        plan: safeCreated.plan || 'FREE',
        isAdmin,
        role: orgRole.toLowerCase(),
      };
    } catch (e: any) {
      if (e.code === 11000) {
        const raceUser =
          await this.userRepository.findOneByEmail(normalizedEmail);
        if (raceUser) {
          const { password: _, ...safeRaceUser } = raceUser;
          return {
            ...safeRaceUser,
            plan: raceUser.plan || 'FREE',
            isAdmin,
            role: orgRole.toLowerCase(),
          };
        }
      }
      throw new InternalServerErrorException(
        'Erro ao autenticar conta Google.',
      );
    }
  }

  async getAllUsers() {
    const users = await this.userRepository.getAllUsers();
    return users.map((u) => ({
      ...u,
      plan: u.plan || 'FREE',
    }));
  }

  async searchUser(term: string) {
    return this.userRepository.searchUser(term);
  }

  async getUser(userId: string) {
    const user = await this.userRepository.getUser(userId);
    if (!user) throw new NotFoundException('Usuário não encontrado');
    return {
      ...user,
      plan: user.plan || 'FREE',
    };
  }

  async updateUserPlan(userId: string, plan: UserPlanType) {
    if (!isValidObjectId(String(userId))) {
      throw new BadRequestException('ID do usuário inválido.');
    }
    const updated = await this.userRepository.updateUser(userId, { plan });
    if (!updated) {
      throw new NotFoundException('Usuário não encontrado.');
    }
    return {
      ...updated,
      plan: updated.plan || plan,
    };
  }

  async findById(id: string) {
    return this.userRepository.getUser(id);
  }

  async updateUser(userId: string, user: UpdateUser) {
    const payload = { ...user } as Partial<IUser>;
    if (payload.functionId !== undefined) {
      payload.functionId =
        payload.functionId && /^[a-f\d]{24}$/i.test(String(payload.functionId))
          ? String(payload.functionId)
          : null;
    }
    const updateUser = await this.userRepository.updateUser(userId, payload);
    if (!updateUser) throw new NotFoundException('Usuário não encontrado');
    return updateUser;
  }

  async deleteUser(userId: string) {
    const deletedUser = await this.userRepository.deleteUser(userId);
    if (!deletedUser) throw new NotFoundException('Usuário não encontrado');
    return { message: `Usuário com id ${userId} deletado com sucesso.` };
  }

  async changeUserPassword(
    userId: string,
    currentPass: string,
    newPass: string,
  ) {
    if (!currentPass || !newPass) {
      throw new BadRequestException(
        'A senha atual e a nova senha são obrigatórias.',
      );
    }

    const user = await this.userRepository.getUserWithPassword(userId);
    if (!user) throw new NotFoundException('Usuário não encontrado.');

    const passwordMatch = await bcrypt.compare(currentPass, user.password);
    if (!passwordMatch) {
      throw new BadRequestException('A senha atual está incorreta.');
    }

    const hashedNewPassword = await bcrypt.hash(newPass, 10);

    await this.userRepository.updateUser(userId, {
      password: hashedNewPassword,
    } as Partial<IUser>);

    return { message: 'Senha atualizada com sucesso.' };
  }

  async forgotPassword(email: string) {
    const user = await this.userRepository.findOneByEmail(email);
    const successMessage = {
      message:
        'Se o e-mail existir em nossa base, um link de recuperação será enviado.',
    };

    if (!user) {
      return successMessage;
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    const expireDate = new Date();
    expireDate.setHours(expireDate.getHours() + 1);

    await this.userRepository.updateUser(String(user._id || user.id), {
      resetPasswordToken: resetTokenHash,
      resetPasswordExpires: expireDate,
    } as Partial<IUser>);

    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;
    await this.mailService.sendPasswordResetEmail(user.email, resetUrl);

    return successMessage;
  }

  async resetPassword(token: string, newPass: string) {
    const resetTokenHash = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const user = await this.userRepository.findOneByResetToken(resetTokenHash);

    // Validação de segurança: verificar existência do usuário e se o token expirou
    if (
      !user ||
      (user.resetPasswordExpires &&
        new Date(user.resetPasswordExpires).getTime() < Date.now())
    ) {
      throw new BadRequestException(
        'Token de recuperação inválido ou expirado. Solicite um novo link.',
      );
    }

    const hashedNewPassword = await bcrypt.hash(newPass, 10);

    await this.userRepository.updateUser(String(user._id || user.id), {
      password: hashedNewPassword,
      resetPasswordToken: null,
      resetPasswordExpires: null,
    } as any);

    return {
      message:
        'Sua senha foi redefinida com sucesso! Você já pode fazer o login.',
    };
  }
}
