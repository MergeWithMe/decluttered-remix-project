import { ReadCommitResult } from 'isomorphic-git'
import { default as dateFormat } from 'dateformat'
import React from 'react'

export interface CommitSummaryProps {
  commit: ReadCommitResult;
}

export const CommitSummary = (props: CommitSummaryProps) => {
  const { commit } = props;

  const getDate = (commit: ReadCommitResult) => {
    const timestamp = commit.commit.author.timestamp;

    if (timestamp) {
      // calculate the difference between the current time and the commit time in days or hours or minutes
      const diff = Math.floor((Date.now() - timestamp * 1000) / 1000 / 60 / 60 / 24);

      if (diff == 0) {
        return "today at " + dateFormat(timestamp * 1000, "HH:MM");
      } else

      if (diff < 1) {
        // return how many hours ago
        return `${Math.floor(diff * 24)} hour(s) ago`;
      }

      if (diff < 7) {
        // return how many days ago
        return `${diff} day(s) ago`;
      }
      if (diff < 365) {
        return dateFormat(timestamp * 1000, "mmm dd");
      }
      return dateFormat(timestamp * 1000, "mmm dd yyyy");
    }
    return "";
  };

  function removeLineBreaks(str: string): string {
    return str.replace(/(\r\n|\n|\r)/gm, '');
  }

  return (
    <>
      <div data-type='commit-summary' data-id={`commit-summary-${removeLineBreaks(commit.commit.message)}-`} className="long-and-truncated ms-2">
        {commit.commit.message}
      </div>
      {commit.commit.author.name || ""}
      <span className="ms-1">{getDate(commit)}</span>
    </>
  )
}
