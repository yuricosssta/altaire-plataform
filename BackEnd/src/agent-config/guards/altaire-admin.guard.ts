import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { OrganizationService } from '../../organization/services/organization.service';

@Injectable()
export class AltaireAdminGuard implements CanActivate {
  constructor(private readonly organizationService: OrganizationService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const userId = request?.user?.sub || request?.user?.id;

    const identity = await this.organizationService.resolveAltaireAdminIdentity(
      String(userId || ''),
    );

    if (!identity) {
      throw new ForbiddenException(
        'Acesso restrito a administradores e owners da organização Altaire.',
      );
    }

    request.altaireAdmin = identity;
    return true;
  }
}
