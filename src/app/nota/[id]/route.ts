import { temDocumento, urlDocumento } from '@/lib/ceaps/notas'

const aviso = (status: number, texto: string) =>
  new Response(
    `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width">` +
      `<title>Nota · Senado Dashboard</title><body style="font-family:sans-serif;max-width:32rem;margin:3rem auto;padding:0 1rem">` +
      `<h1 style="font-size:1.2rem">${texto}</h1><p>Você pode fechar esta aba.</p></body></html>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8' } }
  )

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  // O endereço de destino é fixo: só o número vem da URL
  const url = urlDocumento(Number((await params).id))
  if (!url) return aviso(404, 'Lançamento inválido.')
  if (!(await temDocumento(url))) return aviso(404, 'O Senado não publicou o arquivo desta nota.')
  return Response.redirect(url, 302)
}
