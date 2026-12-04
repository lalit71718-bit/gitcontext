import * as chatService from "../services/chat.service.js";
import { sendSuccess } from "../utils/apiResponse.js";

export async function create(request, response) {
  sendSuccess(response, await chatService.createConversation(request.user.id, request.valid.body), 201);
}

export async function list(request, response) {
  sendSuccess(response, await chatService.listConversations(request.user.id));
}

export async function getOne(request, response) {
  sendSuccess(response, await chatService.getConversation(request.user.id, request.valid.params.id));
}

export async function sendMessage(request, response) {
  const { params, body } = request.valid;
  sendSuccess(response, await chatService.sendMessage(request.user.id, params.id, body.content), 201);
}

export async function review(request, response) {
  sendSuccess(response, await chatService.reviewConversation(request.user.id, request.valid.params.id), 201);
}

export async function remove(request, response) {
  await chatService.deleteConversation(request.user.id, request.valid.params.id);
  response.status(204).end();
}
