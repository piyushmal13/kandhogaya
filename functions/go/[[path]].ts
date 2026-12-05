import { proxyToApiOrigin, type PagesProxyEnv } from "../../_shared/proxyOrigin";

export const onRequest = async (context: {
  request: Request;
  env: PagesProxyEnv;
}): Promise<Response> => {
  return proxyToApiOrigin(context.request, context.env);
};
