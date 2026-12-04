import * as repositoryService from "../services/repository.service.js";
import { sendSuccess } from "../utils/apiResponse.js";

export async function list(request, response) {
  sendSuccess(response, await repositoryService.listRepositories(request.user.id));
}

export async function importOne(request, response) {
  sendSuccess(response, await repositoryService.importRepository(request.user.id, request.valid.body.fullName), 201);
}

export async function getOne(request, response) {
  sendSuccess(response, await repositoryService.getRepository(request.user.id, request.valid.params.id));
}

export async function remove(request, response) {
  await repositoryService.deleteRepository(request.user.id, request.valid.params.id);
  response.status(204).end();
}

export async function startIndexing(request, response) {
  sendSuccess(response, await repositoryService.startIndexing(request.user.id, request.valid.params.id), 202);
}

export async function getAnalysis(request, response) {
  sendSuccess(response, await repositoryService.getAnalysis(request.user.id, request.valid.params.id));
}

export async function getStack(request, response) {
  sendSuccess(response, await repositoryService.getStack(request.user.id, request.valid.params.id));
}

export async function explain(request, response) {
  const { params, body } = request.valid;
  sendSuccess(response, await repositoryService.explain(request.user.id, params.id, body));
}

export async function listFiles(request, response) {
  sendSuccess(response, await repositoryService.listFiles(request.user.id, request.valid.params.id));
}

export async function getFileContent(request, response) {
  const { params, query } = request.valid;
  sendSuccess(response, await repositoryService.getFileContent(request.user.id, params.id, query.path, query.ref));
}

export async function getReadme(request, response) {
  sendSuccess(response, await repositoryService.getReadme(request.user.id, request.valid.params.id));
}

export async function getCommits(request, response) {
  const { params, query } = request.valid;
  sendSuccess(response, await repositoryService.getCommits(request.user.id, params.id, query));
}

export async function getCommit(request, response) {
  const { id, sha } = request.valid.params;
  sendSuccess(response, await repositoryService.getCommit(request.user.id, id, sha));
}

export async function getPulls(request, response) {
  const { params, query } = request.valid;
  sendSuccess(response, await repositoryService.getPulls(request.user.id, params.id, query));
}

export async function getPull(request, response) {
  const { id, number } = request.valid.params;
  sendSuccess(response, await repositoryService.getPull(request.user.id, id, number));
}
