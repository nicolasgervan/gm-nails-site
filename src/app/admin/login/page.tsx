import { loginAction } from "./actions";

const errors: Record<string, string> = {
  "1": "Email o contraseña incorrectos",
  "2": "Demasiados intentos. Probá en unos minutos.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="min-h-screen bg-lilac-50 flex items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl bg-white border border-lilac-100 p-8">
        <h1 className="font-serif text-2xl text-purple-700 text-center font-semibold">GM Nails Studio</h1>
        <p className="text-center text-sm text-ink/70 mt-1 mb-6">Panel de administración</p>
        {error && (
          <p role="alert" className="mb-4 text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">
            {errors[error] ?? "Error al ingresar"}
          </p>
        )}
        <form action={loginAction} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium mb-1">Email</label>
            <input id="email" name="email" type="email" required autoComplete="username"
              className="w-full rounded-lg border border-lilac-300 px-3 py-2" />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium mb-1">Contraseña</label>
            <input id="password" name="password" type="password" required autoComplete="current-password"
              className="w-full rounded-lg border border-lilac-300 px-3 py-2" />
          </div>
          <button type="submit" className="w-full py-3 rounded-full bg-purple-700 text-white font-medium hover:bg-purple-500 transition-colors">
            Ingresar
          </button>
        </form>
      </div>
    </main>
  );
}
