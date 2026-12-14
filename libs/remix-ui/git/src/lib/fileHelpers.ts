import { fileStatusResult } from "../types";

export const getFilesByStatus = (status: string, files: fileStatusResult[]): fileStatusResult[] => {
  const result: fileStatusResult[] = []
  files.map((m) => {
    if (m.statusNames !== undefined) {
      if (m.statusNames && m.statusNames.indexOf(status) > -1) {
        result.push(m)
      }
    }
  });
  return result;
}

export const getFilesWithNotModifiedStatus = (files: fileStatusResult[]): fileStatusResult[] => {
  const result: fileStatusResult[] = []

  files.map((m) => {

    if (m.statusNames !== undefined) {
      if (m.statusNames && m.statusNames.indexOf("unmodified") === -1) {
        result.push(m)
      }
    }
  });
  return result;
}

export const allChangedButNotStagedFiles = (files: fileStatusResult[]): fileStatusResult[] => {
  let allfiles = getFilesWithNotModifiedStatus(files)
  const staged = getFilesByStatus("staged", files)
  allfiles = allfiles.filter((trackedFile) => {
    return staged.findIndex((stagedFile) => stagedFile.filename === trackedFile.filename) === -1
  })
  return allfiles;
}
