/**
 * Vercel Serverless 入口。
 * 把 /api/* 的请求直接交给 server/index.mjs 的 handler，无需改写业务代码。
 * 其他平台（Render / 自建）仍然用 server/index.mjs 直接监听。
 */
export { handleRequest as default } from '../server/index.mjs'
