import { Player } from "@/generated/prisma/client";
import { updatePlayer } from "@/app/admin/players/[id]/actions";

export default function EditPlayerForm({ player }: { player: Player }) {
  const action = updatePlayer.bind(null, player.id);

  return (
    <form action={action} className="form-grid" style={{ maxWidth: 400 }}>
      <label className="field">
        Jersey number
        <input className="input" name="jerseyNumber" type="number" defaultValue={player.jerseyNumber ?? ""} />
      </label>
      <label className="field">
        Class year
        <input className="input" name="classYear" defaultValue={player.classYear ?? ""} placeholder="Fr / So / Jr / Sr" />
      </label>
      <label className="field">
        Position
        <input className="input" name="position" defaultValue={player.position ?? ""} />
      </label>
      <label className="field">
        Login ID
        <input className="input" name="loginIdentifier" defaultValue={player.loginIdentifier} required />
      </label>
      <label className="field">
        Trackman batter ID
        <input
          className="input"
          name="trackmanId"
          defaultValue={player.trackmanId ?? ""}
          placeholder="matches hitting CSV rows to this player"
        />
      </label>
      <label className="field">
        Trackman pitcher ID
        <input
          className="input"
          name="trackmanPitcherId"
          defaultValue={player.trackmanPitcherId ?? ""}
          placeholder="matches pitching CSV rows to this player"
        />
      </label>
      <span className="checkbox-field">
        <input type="checkbox" name="active" defaultChecked={player.active} /> Active
      </span>
      <button type="submit" className="btn btn-primary" style={{ marginTop: 8, width: 120 }}>
        Save
      </button>
    </form>
  );
}
