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
  HitterGameStats,
  PitcherGameStats,
  MotorPreferencesProfile,
  MavenProfile,
} from "@/generated/prisma/client";
import { saveMotorPreferences, saveMavenProfile } from "@/app/admin/players/[id]/actions";
import HittingSection from "@/components/profile/HittingSection";
import PitchingSection from "@/components/profile/PitchingSection";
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
  hitterGameStats,
  pitcherGameStats,
  motorPreferences,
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
  hitterGameStats: HitterGameStats[];
  pitcherGameStats: PitcherGameStats[];
  motorPreferences: MotorPreferencesProfile | null;
  mavenProfile: MavenProfile | null;
  editable: boolean;
}) {
  const motorNotes = (motorPreferences?.data as { notes?: string } | undefined)?.notes ?? "";
  const mavenNotes = (mavenProfile?.data as { notes?: string } | undefined)?.notes ?? "";

  const hasHittingData =
    fallStats.length > 0 ||
    pitchRates.length > 0 ||
    exitData.length > 0 ||
    batTracking.length > 0 ||
    pitchEvents.length > 0 ||
    hitterGameStats.length > 0;
  const hasPitchingData =
    pitchingGameEntries.length > 0 || pitcherPitchTypes.length > 0 || pitcherPitchEvents.length > 0 || pitcherGameStats.length > 0;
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
        <HittingSection
          playerId={player.id}
          fallStats={fallStats}
          pitchRates={pitchRates}
          exitData={exitData}
          batTracking={batTracking}
          pitchEvents={pitchEvents}
          gameStats={hitterGameStats}
          editable={editable}
        />
      )}

      {showPitching && (
        <PitchingSection
          playerId={player.id}
          pitchingGameEntries={pitchingGameEntries}
          pitcherPitchTypes={pitcherPitchTypes}
          pitcherPitchEvents={pitcherPitchEvents}
          gameStats={pitcherGameStats}
          editable={editable}
        />
      )}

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
