import { initials } from "@/src/lib/format";

import { communityAccent } from "./ui";

export function CommunityLogo({
  community,
  large,
}: {
  community: { name: string; logoUrl: string | null; accentColor: string };
  large?: boolean;
}) {
  return (
    <span
      className={`community-logo${large ? " community-logo--large" : ""}`}
      style={communityAccent(community.accentColor)}
      aria-hidden="true"
    >
      {community.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL externa configurada por cada comunidad
        <img src={community.logoUrl} alt="" referrerPolicy="no-referrer" />
      ) : (
        initials(community.name)
      )}
    </span>
  );
}
