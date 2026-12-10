import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { OrganizationService } from '../../organization/services/organization.service';
import { AltaireAdminGuard } from './altaire-admin.guard';

function createHttpContext(req: Record<string, any>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
}

describe('AltaireAdminGuard', () => {
  let orgService: { resolveAltaireAdminIdentity: jest.Mock };
  let guard: AltaireAdminGuard;

  beforeEach(() => {
    orgService = {
      resolveAltaireAdminIdentity: jest.fn(),
    };
    guard = new AltaireAdminGuard(orgService as unknown as OrganizationService);
  });

  it('allows OWNER or ADMIN resolved on server and attaches request.altaireAdmin', async () => {
    const identity = {
      organizationId: '507f1f77bcf86cd799439011',
      userId: '507f1f77bcf86cd799439012',
      email: 'owner@altaire.com',
      role: 'OWNER' as const,
    };
    orgService.resolveAltaireAdminIdentity.mockResolvedValue(identity);

    const req: Record<string, any> = {
      user: { sub: identity.userId, role: 'MEMBER' },
    };

    await expect(guard.canActivate(createHttpContext(req))).resolves.toBe(true);
    expect(req.altaireAdmin).toEqual(identity);
    expect(orgService.resolveAltaireAdminIdentity).toHaveBeenCalledWith(
      identity.userId,
    );
  });

  it('rejects MEMBER, CLIENT, EXTERNAL or forged JWT ADMIN claim when server resolves null', async () => {
    orgService.resolveAltaireAdminIdentity.mockResolvedValue(null);

    const req: Record<string, any> = {
      user: { sub: '507f1f77bcf86cd799439099', role: 'ADMIN' },
    };

    await expect(guard.canActivate(createHttpContext(req))).rejects.toThrow(
      ForbiddenException,
    );
    expect(req.altaireAdmin).toBeUndefined();
  });
});
