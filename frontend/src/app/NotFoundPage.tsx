import { Link } from 'react-router'

import { buttonVariants } from '@/shared/ui/button'

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="text-3xl font-bold">Pagina nu exista</h1>
      <p className="text-base text-muted-foreground">
        Linkul poate fi gresit sau pagina a fost mutata.
      </p>
      <Link to="/" className={buttonVariants()}>
        Mergi la pagina principala
      </Link>
    </main>
  )
}
