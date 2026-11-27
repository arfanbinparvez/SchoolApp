import { useEffect, useState, type ReactNode } from "react"
import { Navigate, useNavigate } from "react-router-dom"
import { Eye, EyeOff } from "lucide-react"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Field, Input } from "@/components/ui/input"
import { Alert } from "@/components/ui/alert"
import { useAuth } from "@/lib/auth"

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-900 p-6">
      <div
        className="absolute inset-0 scale-110 bg-cover bg-center blur-[2px] brightness-75 saturate-125"
        style={{
          backgroundImage:
            "url('https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=1600&q=80')",
        }}
      />
      <div className="absolute inset-0 bg-slate-900/45" />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-md rounded-3xl border border-white/70 bg-white/90 p-8 shadow-[0_24px_80px_rgba(15,23,42,0.18)] backdrop-blur-md"
      >
        <p className="text-xs font-semibold tracking-[0.28em] text-teal-700">School Record Management System</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-600">{subtitle}</p>
        <div className="mt-8">{children}</div>
      </motion.div>
    </div>
  )
}

function PasswordField({
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder: string
  autoComplete: string
}) {
  const [visible, setVisible] = useState(false)
  return (
    <Field label={label}>
      <div className="relative">
        <Input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required
          minLength={autoComplete.includes("new") ? 8 : undefined}
        />
        <button
          type="button"
          className="absolute inset-y-0 right-0 px-3 text-slate-500"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </Field>
  )
}

export function LoginPage() {
  const { user, setupRequired, login, error, isLoading, clearError } = useAuth()
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const navigate = useNavigate()

  useEffect(() => {
    clearError()
  }, [clearError])

  if (setupRequired) return <Navigate to="/setup" replace />
  if (user) return <Navigate to="/" replace />

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to continue to the school office dashboard.">
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault()
          try {
            await login(username.trim(), password)
            navigate("/")
          } catch {
            // Error is shown from auth state.
          }
        }}
      >
        <Field label="Username">
          <Input value={username} onChange={(event) => setUsername(event.target.value)} placeholder="admin" autoComplete="username" required />
        </Field>
        <PasswordField label="Password" value={password} onChange={setPassword} placeholder="Enter your password" autoComplete="current-password" />
        {error ? <Alert tone="error">{error}</Alert> : null}
        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? "Signing in..." : "Sign in"}
        </Button>
        <p className="text-center text-sm text-slate-600">
          <button type="button" className="font-medium text-teal-800 hover:underline" onClick={() => navigate("/recover")}>
            Forgot password?
          </button>
        </p>
      </form>
    </AuthShell>
  )
}

export function SetupPage() {
  const { user, setupRequired, setup, error, isLoading, clearError } = useAuth()
  const [fullName, setFullName] = useState("")
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const navigate = useNavigate()

  useEffect(() => {
    clearError()
  }, [clearError])

  if (!setupRequired && user) return <Navigate to="/" replace />
  if (!setupRequired) return <Navigate to="/login" replace />

  return (
    <AuthShell title="Initial setup" subtitle="Create the first administrator account to start the system.">
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault()
          try {
            await setup({ fullName: fullName.trim(), username: username.trim(), password })
            navigate("/")
          } catch {
            // Error is shown from auth state.
          }
        }}
      >
        <Field label="Full name">
          <Input value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Jane Doe" required />
        </Field>
        <Field label="Username">
          <Input value={username} onChange={(event) => setUsername(event.target.value)} placeholder="admin" autoComplete="username" required />
        </Field>
        <PasswordField
          label="Password"
          value={password}
          onChange={setPassword}
          placeholder="At least 8 characters"
          autoComplete="new-password"
        />
        {error ? <Alert tone="error">{error}</Alert> : null}
        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? "Creating account..." : "Create admin account"}
        </Button>
      </form>
    </AuthShell>
  )
}

export function RecoverPage() {
  const { user, setupRequired, recover, error, isLoading, clearError } = useAuth()
  const [username, setUsername] = useState("")
  const [recoveryKey, setRecoveryKey] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [nextKey, setNextKey] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    clearError()
  }, [clearError])

  if (setupRequired) return <Navigate to="/setup" replace />
  if (user) return <Navigate to="/" replace />

  if (nextKey) {
    return (
      <AuthShell title="Recovery complete" subtitle="Save the new recovery key. It is shown only once.">
        <Alert tone="warning" title="New recovery key">
          <p className="mt-2 break-all font-mono text-sm">{nextKey}</p>
        </Alert>
        <div className="mt-4 flex gap-2">
          <Button
            type="button"
            className="flex-1"
            onClick={async () => {
              await navigator.clipboard.writeText(nextKey)
              setCopied(true)
            }}
          >
            {copied ? "Copied" : "Copy key"}
          </Button>
          <Button type="button" variant="outline" className="flex-1" onClick={() => navigate("/login")}>
            Back to sign in
          </Button>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Recover account" subtitle="Enter your username, recovery key, and choose a new password.">
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault()
          setLocalError(null)
          if (newPassword !== confirmPassword) {
            setLocalError("New passwords do not match.")
            return
          }
          try {
            const key = await recover({ username: username.trim(), recoveryKey: recoveryKey.trim(), newPassword })
            setNextKey(key)
          } catch {
            // Error is shown from auth state.
          }
        }}
      >
        <Field label="Username">
          <Input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" required />
        </Field>
        <Field label="Recovery key">
          <Input value={recoveryKey} onChange={(event) => setRecoveryKey(event.target.value)} placeholder="Paste your recovery key" required />
        </Field>
        <PasswordField label="New password" value={newPassword} onChange={setNewPassword} placeholder="At least 8 characters" autoComplete="new-password" />
        <PasswordField label="Confirm new password" value={confirmPassword} onChange={setConfirmPassword} placeholder="Repeat new password" autoComplete="new-password" />
        {localError || error ? <Alert tone="error">{localError ?? error}</Alert> : null}
        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? "Recovering account..." : "Reset password"}
        </Button>
        <p className="text-center text-sm text-slate-600">
          <button type="button" className="font-medium text-teal-800 hover:underline" onClick={() => navigate("/login")}>
            Back to sign in
          </button>
        </p>
      </form>
    </AuthShell>
  )
}

export function AuthLoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100">
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-4 text-sm text-slate-600 shadow-sm">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-teal-700" />
        Checking your session...
      </div>
    </div>
  )
}
