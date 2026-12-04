"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    const result = await signIn("credentials", { email, password, redirect: false });
    if (result?.error) {
      setErreur("Email ou mot de passe incorrect.");
      return;
    }
    router.push("/");
  }

  return (
    <main className="login-card">
      <h1>Connexion</h1>
      <form onSubmit={handleSubmit}>
        <label className="form-field">
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="form-field">
          Mot de passe
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {erreur && <p className="alert" role="alert">{erreur}</p>}
        <button className="btn" type="submit">Se connecter</button>
      </form>
    </main>
  );
}
