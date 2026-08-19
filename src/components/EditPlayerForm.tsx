import { Player } from "@/generated/prisma/client";
import { updatePlayer } from "@/app/admin/players/[id]/actions";

export default function EditPlayerForm({ player }: { player: Player }) {
  const action = updatePlayer.bind(null, player.id);

  return (
    <form action={action} style={{ display: "grid", gap: 8, maxWidth: 400 }}>
      <label>
        Jersey number
        <input
          name="jerseyNumber"
          type="number"
          defaultValue={player.jerseyNumber ?? ""}
          style={{ display: "block", width: "100%", padding: 6 }}
        />
      </label>
      <label>
        Class year
        <input
          name="classYear"
          defaultValue={player.classYear ?? ""}
          placeholder="Fr / So / Jr / Sr"
          style={{ display: "block", width: "100%", padding: 6 }}
        />
      </label>
      <label>
        Position
        <input name="position" defaultValue={player.position ?? ""} style={{ display: "block", width: "100%", padding: 6 }} />
      </label>
      <label>
        Trackman batter ID
        <input
          name="trackmanId"
          defaultValue={player.trackmanId ?? ""}
          placeholder="matches CSV uploads to this player"
          style={{ display: "block", width: "100%", padding: 6 }}
        />
      </label>
      <label>
        <input type="checkbox" name="active" defaultChecked={player.active} /> Active
      </label>
      <button type="submit" style={{ padding: 8, marginTop: 8, width: 120 }}>
        Save
      </button>
    </form>
  );
}
