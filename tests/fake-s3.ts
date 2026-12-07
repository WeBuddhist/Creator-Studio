import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"

/* Just enough of S3 for the storage module's tests: single and multipart
   uploads, HEAD, ranged GET and DELETE, kept in memory. It checks no
   signatures. Start it, point the AWS_* variables at it with useFakeS3. */

type Stored = { body: Buffer; type: string }

export async function startFakeS3() {
  const objects = new Map<string, Stored>()
  const uploads = new Map<string, { type: string; parts: Map<number, Buffer> }>()
  let nextUpload = 1

  const server: Server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://fake")
    const key = decodeURIComponent(url.pathname)
    const chunks: Buffer[] = []
    for await (const chunk of request) chunks.push(chunk as Buffer)
    const body = Buffer.concat(chunks)
    const uploadId = url.searchParams.get("uploadId")
    const xml = (text: string) => response.writeHead(200, { "Content-Type": "application/xml" }).end(text)

    if (request.method === "POST" && url.searchParams.has("uploads")) {
      const id = `upload-${nextUpload++}`
      uploads.set(id, { type: String(request.headers["content-type"] ?? "application/octet-stream"), parts: new Map() })
      return xml(`<InitiateMultipartUploadResult><UploadId>${id}</UploadId></InitiateMultipartUploadResult>`)
    }
    if (request.method === "PUT" && uploadId) {
      const upload = uploads.get(uploadId)
      if (!upload) return response.writeHead(404).end()
      const part = Number(url.searchParams.get("partNumber"))
      upload.parts.set(part, body)
      return response.writeHead(200, { ETag: `"part-${part}"` }).end()
    }
    if (request.method === "POST" && uploadId) {
      const upload = uploads.get(uploadId)
      if (!upload) return response.writeHead(404).end()
      const order = [...body.toString().matchAll(/<PartNumber>(\d+)<\/PartNumber>/g)].map((match) => Number(match[1]))
      if (order.some((part) => !upload.parts.has(part))) return response.writeHead(400).end("<Error><Code>InvalidPart</Code></Error>")
      objects.set(key, { body: Buffer.concat(order.map((part) => upload.parts.get(part)!)), type: upload.type })
      uploads.delete(uploadId)
      return xml(`<CompleteMultipartUploadResult><ETag>"whole"</ETag></CompleteMultipartUploadResult>`)
    }
    if (request.method === "DELETE" && uploadId) {
      uploads.delete(uploadId)
      return response.writeHead(204).end()
    }
    if (request.method === "PUT") {
      objects.set(key, { body, type: String(request.headers["content-type"] ?? "application/octet-stream") })
      return response.writeHead(200, { ETag: '"whole"' }).end()
    }
    if (request.method === "DELETE") {
      objects.delete(key)
      return response.writeHead(204).end()
    }
    const found = objects.get(key)
    if (!found) return response.writeHead(404).end()
    if (request.method === "HEAD") {
      return response.writeHead(200, { "Content-Length": found.body.length, "Content-Type": found.type }).end()
    }
    const range = /bytes=(\d+)-(\d+)/.exec(String(request.headers.range ?? ""))
    const slice = range ? found.body.subarray(Number(range[1]), Number(range[2]) + 1) : found.body
    return response.writeHead(range ? 206 : 200, { "Content-Length": slice.length, "Content-Type": found.type }).end(slice)
  })

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  const endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  return {
    endpoint,
    objects,
    uploads,
    /** Points the storage module at this server. */
    use() {
      Object.assign(process.env, {
        AWS_ACCESS_KEY: "test",
        AWS_SECRET_KEY: "test",
        AWS_REGION: "us-east-1",
        AWS_BUCKET_NAME: "studio-test",
        AWS_ENDPOINT_URL: endpoint,
      })
    },
    stop: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}
