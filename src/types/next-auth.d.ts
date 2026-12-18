import 'next-auth';
declare module 'next-auth' {
  interface User { login?: string; presencePhoto?: string | null }
  interface Session { user: { id: string; login: string; presencePhoto?: string | null; name?: string | null; email?: string | null; image?: string | null } }
}
