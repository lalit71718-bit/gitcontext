import * as userService from "../services/user.service.js";
import { sendSuccess } from "../utils/apiResponse.js";

export async function getMe(request, response) {
  sendSuccess(response, await userService.getProfile(request.user.id));
}

export async function updateMe(request, response) {
  sendSuccess(response, await userService.updateProfile(request.user.id, request.valid.body));
}
