import { z } from 'zod';

export const updateMemberRoleSchema = z.object({
  role: z.enum(['Admin', 'Member'], {
    errorMap: () => ({ message: 'Role must be Admin or Member' }),
  }),
});
