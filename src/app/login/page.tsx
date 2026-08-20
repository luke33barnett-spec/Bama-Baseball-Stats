"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Crest from "@/components/Crest";

export default function LoginPage() {
  const router = useRouter();
  const [type, setType] = useState<"admin" | "player">("player");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Login failed");
        return;
      }
      router.push(type === "admin" ? "/admin" : "/player");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 26 }}>
          <Crest size={36} />
          <div>
            <div className="eyebrow">Alabama Baseball</div>
            <h1 style={{ fontSize: 20 }}>Hitter &amp; Pitcher Stats</h1>
          </div>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab ${type === "player" ? "active" : ""}`}
            onClick={() => setType("player")}
          >
            Player Login
          </button>
          <button
            type="button"
            className={`auth-tab ${type === "admin" ? "active" : ""}`}
            onClick={() => setType("admin")}
          >
            Coach / Admin
          </button>
        </div>

        <form onSubmit={handleSubmit} className="form-grid">
          {type === "player" && (
            <label className="field">
              Login ID (last name)
              <input
                className="input"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="e.g. smith"
                required
              />
            </label>
          )}

          <label className="field">
            Password
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>

          {error && (
            <p style={{ color: "var(--danger)", fontSize: 13, fontWeight: 600 }}>{error}</p>
          )}

          <button type="submit" disabled={loading} className="btn btn-primary" style={{ marginTop: 4 }}>
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
