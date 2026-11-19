/* eslint-disable @next/next/no-img-element -- ilustraciones estáticas pequeñas de /public/kairu */
import { formatNumber } from "@/src/lib/format";
import { kairuStages, levelIcon, stageForLevel, stageIcon, type ArokiState, arokiSrc } from "@/src/lib/kairu";

/** Tarjeta de nivel del tema Kairu: ilustración, etapa y barra de progreso. */
export function KairuLevel({
  level,
  name,
  percent,
  detail,
  size = 56,
}: {
  level: number;
  name: string;
  percent: number;
  detail?: string;
  size?: number;
}) {
  const stage = stageForLevel(level);
  const art = levelIcon(level);
  return (
    <div className="kairu-level">
      {art ? (
        <img className="kairu-level__art" src={art} alt="" width={size} height={size} />
      ) : (
        <span className="kairu-level__art kairu-level__art--plain" style={{ width: size, height: size }}>{level}</span>
      )}
      <div className="kairu-level__body">
        <strong>Nivel {level} · {name}</strong>
        <p className="kairu-level__stage">
          <img src={stageIcon(stage)} alt="" width={18} height={18} />
          Etapa {stage.name} · {stage.subtitle}
        </p>
        <div
          className="kairu-bar"
          role="progressbar"
          aria-label={`Progreso del nivel ${level}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <span style={{ width: `${percent}%` }} />
        </div>
        {detail && <p className="small muted">{detail}</p>}
      </div>
    </div>
  );
}

/** Escalera de niveles agrupada por etapa. */
export function KairuLadder({
  levels,
  current,
}: {
  levels: readonly { level: number; name: string; xpRequired: number }[];
  current: number;
}) {
  const groups = kairuStages
    .map((stage) => ({ stage, levels: levels.filter((level) => stageForLevel(level.level).key === stage.key) }))
    .filter((group) => group.levels.length > 0);
  return (
    <div className="kairu-ladder">
      {groups.map(({ stage, levels: stageLevels }) => (
        <section key={stage.key} className="kairu-ladder__stage" data-current={stageLevels.some((l) => l.level === current) || undefined}>
          <header>
            <img src={stageIcon(stage)} alt="" width={36} height={36} />
            <div>
              <strong>{stage.name}</strong>
              <span>{stage.subtitle}</span>
            </div>
          </header>
          {stageLevels.map((level) => {
            const art = levelIcon(level.level);
            return (
              <div className="kairu-ladder__level" key={level.level} data-current={level.level === current || undefined}>
                {art ? <img src={art} alt="" width={28} height={28} /> : <span className="kairu-ladder__num">{level.level}</span>}
                <span>{level.name}</span>
                <span className="tabular">{formatNumber(level.xpRequired)} XP</span>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}

export function Aroki({ state, size = 64 }: { state: ArokiState; size?: number }) {
  return <img className="aroki" src={arokiSrc(state)} alt="" width={size} height={size} />;
}
