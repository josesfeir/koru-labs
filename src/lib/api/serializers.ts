/** La API expone esta forma, no las filas de la base: un campo nuevo no se publica solo. */
export function serializeMember(member: {
  id: string;
  role: string;
  status: string;
  xp: number;
  level: number;
  streakDays: number;
  joinedAt: Date;
  user: { name: string; email: string };
}) {
  return {
    id: member.id,
    name: member.user.name,
    email: member.user.email,
    role: member.role,
    status: member.status,
    xp: member.xp,
    level: member.level,
    streakDays: member.streakDays,
    joinedAt: member.joinedAt,
  };
}
