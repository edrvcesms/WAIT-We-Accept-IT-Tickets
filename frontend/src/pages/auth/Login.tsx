import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useAuthStore } from "../../store/authStore";
import { Link } from "react-router-dom";
import dost from "../../assets/dost.png"
export default function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const login = useAuthStore((state) => state.login);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await login(email, password);
      // AuthRoutes redirects by role
    } catch {
      setError("Sign-in failed. Please check your email and password.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-screen w-full grid-rows-[auto_1fr] bg-white text-left text-slate-900 lg:grid-cols-2 lg:grid-rows-1">
      <aside className="flex flex-col justify-between gap-8 border-b-4 border-blue-600 bg-emerald-950 p-6 text-white lg:border-b-0 lg:border-r-4 lg:p-10">
        <header className="flex items-center gap-3">
          {/* Put your logo file at public/dost-logo.png */}
          <img src={dost} alt="DOST logo" className="size-14 object-contain p-1" />
          <div>
            <p className="text-sm text-emerald-100">Department of Science and Technology</p>
            <p className="font-semibold">Forest Products Research and Development Institute</p>
          </div>
        </header>
        <div className="max-w-md">
          <p className="text-2xl font-semibold lg:text-4xl text-nowrap">IT Services Job Order Request</p>
          <p className="mt-3 text-emerald-100">Submit service requests and monitor their status.</p>
        </div>
        <p className="hidden text-sm text-emerald-200 lg:block">For authorized use only.</p>
      </aside>
      <section className="grid place-items-center p-6">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-semibold">Sign in</h1>
          <p className="mb-6 mt-1 text-slate-600">Enter your account details to continue.</p>
          <form className="grid gap-4" onSubmit={handleSubmit}>
            <label className="grid gap-1.5 text-sm font-medium">
              Email address
              <input className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-base font-normal text-slate-900 focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/25" type="email" name="email" autoComplete="email" required
                  value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Password
              <span className="relative block">
                <input className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-base font-normal text-slate-900 focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/25 pr-11" type={showPassword ? "text" : "password"} name="password" autoComplete="current-password" required
                  value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 px-3 text-slate-500 hover:text-slate-800">
                  {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </button>
              </span>
            </label>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={isSubmitting}
              className="rounded-md bg-emerald-900 py-2.5 font-medium text-white hover:bg-emerald-950 disabled:cursor-wait disabled:opacity-60">
              {isSubmitting ? "Signing in..." : "Sign in"}
            </button>
          </form>
          <p className="mt-6 text-sm text-slate-600">No account yet? <Link className="font-medium text-emerald-900 underline" to="/register">Register</Link></p>
        </div>
      </section>
    </main>
  );
}