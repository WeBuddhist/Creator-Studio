/* For the host's health check: the server is up and answering. It reads
   nothing, so a database hiccup does not take the site out of rotation or
   block a deploy. */
export function GET() {
  return Response.json({ ok: true })
}
