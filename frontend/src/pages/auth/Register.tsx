import { Eye, EyeOff } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { useAuthStore } from "../../store/authStore";
import { Link, useNavigate } from "react-router-dom";
import dost from "../../assets/dost.png"
export default function Register() {
  const [showPassword, setShowPassword] = useState(false);
  const register = useAuthStore((state) => state.register);
  const navigate = useNavigate();
  const [values, setValues] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) =>
    setValues({ ...values, [e.target.name]: e.target.value });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (values.password !== values.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        name: values.name,
        email: values.email,
        password: values.password,
        password_confirmation: values.confirmPassword,
      });
      navigate("/login"); // goes to their dashboard if already logged in
    } catch {
      setError("Registration failed. Please try again.");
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
          <p className="text-2xl font-semibold lg:text-4xl">WAIT - We Accept IT Tickets</p>
          <p className="mt-3 text-emerald-100">Submit service requests and monitor their status.</p>
        </div>
        <p className="hidden text-sm text-emerald-200 lg:block">For authorized use only.</p>
      </aside>
      <section className="grid place-items-center p-6">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-semibold">Create an account</h1>
          <p className="mb-6 mt-1 text-slate-600">All fields are required.</p>
          <form className="grid gap-4" onSubmit={handleSubmit}>
            <label className="grid gap-1.5 text-sm font-medium">
              Full name
              <input className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-base font-normal text-slate-900 focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/25" type="text" name="name" autoComplete="name" required
                  value={values.name} onChange={handleChange} />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Email address
              <input className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-base font-normal text-slate-900 focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/25" type="email" name="email" autoComplete="email" required
                  value={values.email} onChange={handleChange} />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Password
              <span className="relative block">
                <input className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-base font-normal text-slate-900 focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/25 pr-11" type={showPassword ? "text" : "password"} minLength={8} name="password" autoComplete="new-password" required
                  value={values.password} onChange={handleChange} />
                <button type="button" onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 px-3 text-slate-500 hover:text-slate-800">
                  {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </button>
              </span>
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Confirm password
              <span className="relative block">
                <input className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-base font-normal text-slate-900 focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/25 pr-11" type={showPassword ? "text" : "password"} name="confirmPassword" autoComplete="new-password" required
                  value={values.confirmPassword} onChange={handleChange} />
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
              {isSubmitting ? "Creating account..." : "Create account"}
            </button>
          </form>
          <p className="mt-6 text-sm text-slate-600">Already registered? <Link className="font-medium text-emerald-900 underline" to="/login">Sign in</Link></p>
        </div>
      </section>
    </main>
  );
}