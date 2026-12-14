import { AppState } from "../interface";

export const appInitialState: AppState = {
  currentBranch: null,
  needsGitInit: true,
  canUseGit: false,
}
