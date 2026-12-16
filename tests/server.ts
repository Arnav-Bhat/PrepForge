import { preview } from 'vite'
export default async function start() {
  const server = await preview({ preview: { port: 4198, host: 'localhost', strictPort: true } })
  return async () => {
    if ('closeAllConnections' in server.httpServer) server.httpServer.closeAllConnections()
    await server.close()
  }
}
