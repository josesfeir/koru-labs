import { z } from "zod";

import { apiRoute } from "@/src/lib/api/http";
import { getLeaderboard } from "@/src/lib/gamification/queries";

export const GET = apiRoute("READ", async ({ community, url }) => {
  const window = z
    .enum(["7d", "30d", "all"], { error: "window debe ser 7d, 30d o all." })
    .parse(url.searchParams.get("window") ?? "30d");
  const leaders = await getLeaderboard(community.id, window);
  return {
    data: leaders.map((leader, index) => ({
      rank: index + 1,
      memberId: leader.id,
      name: leader.user.name,
      level: leader.level,
      points: leader.points,
    })),
  };
});
