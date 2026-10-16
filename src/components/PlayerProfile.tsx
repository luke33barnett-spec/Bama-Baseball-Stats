import {
  Player,
  FallStatEntry,
  HitterPitchRate,
  HitterExitData,
  HitterBatTracking,
  PitchEvent,
  PitchingGameEntry,
  PitcherPitchTypeSession,
  PitcherPitchEvent,
  GameReport,
  MotorPreferencesProfile,
  CresseyEvalProfile,
  MavenProfile,
} from "@/generated/prisma/client";
import { saveMotorPreferences, saveCresseyEval, saveMavenProfile } from "@/app/admin/players/[id]/actions";
import HittingSection from "@/components/profile/HittingSection";
import PitchingSection from "@/components/profile/PitchingSection";
import { GameReportsSection } from "@/components/profile/GameReportsSection";
import { ProfileNotesForm } from "@/components/profile/shared";
import { classifyPlayerRole } from "@/lib/playerRole";

export default function PlayerProfile({
  player,
  fallStats,
  pitchRates,
  exitData,
  batTracking,
  pitchEvents,
  pitchingGameEntries,
  pitcherPitchTypes,
  pitcherPitchEvents,
  gameReports,
  motorPreferences,
  cresseyEval,
  mavenProfile,
  editable,
}: {
  player: Player;
  fallStats: FallStatEntry[];
  pitchRates: HitterPitchRate[];
  exitData: HitterExitData[];
  batTracking: HitterBatTracking[];
  pitchEvents: PitchEvent[];
  pitchingGameEntries: PitchingGameEntry[];
  pitcherPitchTypes: PitcherPitchTypeSession[];
  pitcherPitchEvents: PitcherPitchEvent[];
  gameReports: Pick<GameReport, "id" | "sessionDate" | "opponentLabel" | "role" | "createdAt">[];
  motorPreferences: MotorPreferencesProfile | null;
  cresseyEval: CresseyEvalProfile | null;
  mavenProfile: MavenProfile | null;
  editable: boolean;
}) {
  const motorNotes = (motorPreferences?.data as { notes?: string } | undefined)?.notes ?? "";
  const cresseyNotes = (cresseyEval?.data as { notes?: string } | undefined)?.notes ?? "";
  const mavenNotes = (mavenProfile?.data as { notes?: string } | undefined)?.notes ?? "";

  const hittingReports = gameReports.filter((r) => r.role === "hitting");
  const pitchingReports = gameReports.filter((r) => r.role === "pitching");

  const hasHittingData =
    fallStats.length > 0 || pitchRates.length > 0 || exitData.length > 0 || batTracking.length > 0 || pitchEvents.length > 0;
  const hasPitchingData = pitchingGameEntries.length > 0 || pitcherPitchTypes.length > 0 || pitcherPitchEvents.length > 0;
  const { showHitting, showPitching } = classifyPlayerRole({
    position: player.position,
    trackmanId: player.trackmanId,
    trackmanPitcherId: player.trackmanPitcherId,
    hasHittingData,
    hasPitchingData,
  });

  return (
    <div>
      <div className="page-header">
        <div className="eyebrow">Player Profile</div>
        <h1>
          {player.jerseyNumber !== null ? `#${player.jerseyNumber} ` : ""}
          {player.firstName} {player.lastName}
        </h1>
        <p className="subtitle">{[player.classYear, player.position].filter(Boolean).join(" · ") || "—"}</p>
      </div>

      {showHitting && (
        <>
          <HittingSection
            playerId={player.id}
            fallStats={fallStats}
            pitchRates={pitchRates}
            exitData={exitData}
            batTracking={batTracking}
            pitchEvents={pitchEvents}
            editable={editable}
          />
          <GameReportsSection title="Post Game Reports (Hitting)" reports={hittingReports} />
        </>
      )}

      {showPitching && (
        <>
          <PitchingSection
            playerId={player.id}
            pitchingGameEntries={pitchingGameEntries}
            pitcherPitchTypes={pitcherPitchTypes}
            pitcherPitchEvents={pitcherPitchEvents}
            editable={editable}
          />
          <GameReportsSection title="Post Game Reports (Pitching)" reports={pitchingReports} />
        </>
      )}

      {showHitting && (
        <div className="card card-section">
          <h2>Motor Preferences Profile</h2>
          {editable ? (
            <ProfileNotesForm action={saveMotorPreferences.bind(null, player.id)} initial={motorNotes} />
          ) : (
            <p className="muted" style={{ whiteSpace: "pre-wrap" }}>
              {motorNotes || "Not entered yet."}
            </p>
          )}
        </div>
      )}

      {showPitching && (
        <div className="card card-section">
          <h2>Cressey Eval</h2>
          {editable ? (
            <ProfileNotesForm action={saveCresseyEval.bind(null, player.id)} initial={cresseyNotes} />
          ) : (
            <p className="muted" style={{ whiteSpace: "pre-wrap" }}>
              {cresseyNotes || "Not entered yet."}
            </p>
          )}
        </div>
      )}

      <div className="card card-section">
        <h2>Maven Profile</h2>
        {editable ? (
          <ProfileNotesForm action={saveMavenProfile.bind(null, player.id)} initial={mavenNotes} />
        ) : (
          <p className="muted" style={{ whiteSpace: "pre-wrap" }}>
            {mavenNotes || "Not entered yet."}
          </p>
        )}
      </div>
    </div>
  );
}
