import { CommunityShell } from "@/src/components/community-shell";
import { requireMember } from "@/src/lib/auth/guards";

export default async function MemberLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { community, user, member } = await requireMember((await params).slug);
  return (
    <CommunityShell community={community} user={user} role={member.role} lastActiveDay={member.lastActiveDay}>
      {children}
    </CommunityShell>
  );
}
