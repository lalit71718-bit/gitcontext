import * as authService from "../services/auth.service.js";
import * as oauthService from "../services/oauth.service.js";
import { sendSuccess } from "../utils/apiResponse.js";

// Controllers read the request, call a service and send the response.
// Express 5 forwards errors from async functions to the error handler.
export function startLogin(request, response) {
  sendSuccess(response, oauthService.startLogin(request.valid.params.provider));
}

export async function finishLogin(request, response) {
  const { params, body } = request.valid;
  sendSuccess(response, await oauthService.finishLogin(params.provider, body));
}

export async function refresh(request, response) {
  sendSuccess(response, await authService.refresh(request.valid.body.refreshToken));
}

export async function logout(request, response) {
  await authService.logout(request.valid.body.refreshToken);
  response.status(204).end();
}
