import copy from 'copy-to-clipboard'
import React from 'react'
import ReactMarkdown from 'react-markdown'
import rehypeRaw from 'rehype-raw'
import rehypeSanitize from 'rehype-sanitize'
import remarkGfm from 'remark-gfm'
import '../css/markdown.css'

function normalizeMarkdown(input: string): string {
  if (typeof input !== 'string') {
    return ''
  }
  return input
    .trim()
    .replace(/\n{2,}/g, '\n\n')
    .replace(/[ \t]+$/gm, '')
}

export function RemixMdRenderer({ markDownContent, theme }: { markDownContent: string, theme: string }): React.ReactNode {

  return (
    <ReactMarkdown
      remarkPlugins={[[remarkGfm, {}]]}
      remarkRehypeOptions={{}}
      rehypePlugins={[rehypeRaw, rehypeSanitize]}
      components={{
      // Code blocks and inline code
        code({ node, inline, className, children, ...props }) {
          const text = String(children).replace(/\n$/, '')
          const match = /language-(\w+)/.exec(className || '')
          const language = match ? match[1] : ''
          if (inline) {
            return (
              <code className="md-inline-code" {...props}>
                {text}
              </code>
            )
          }
          return (
            <div className="md-code-block-wrapper">
              {language && (
                <div className={`md-code-header ${theme === 'Dark' ? 'text-white' : 'text-dark'}`}>
                  <span className="md-code-language">{language}</span>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-info border border-info"
                    onClick={() => copy(text)}
                  >
                    <i className="fa-regular fa-copy"></i>
                  </button>
                </div>
              )}
              {!language && (
                <button
                  type="button"
                  className="md-copy-btn md-copy-btn-absolute"
                  onClick={() => copy(text)}
                >
                  <i className="fa-regular fa-copy"></i>
                </button>
              )}
              <pre className="md-code-pre">
                <code className={className}>{text}</code>
              </pre>
            </div>
          )
        },
        // Paragraphs
        p: ({ node, ...props }) => (
          <p className="md-paragraph" {...props} />
        ),
        // Headings
        h1: ({ node, ...props }) => (
          <h1 className="md-heading md-h1 fs-5 mb-1" {...props} />
        ),
        h2: ({ node, ...props }) => (
          <h2 className="md-heading md-h2 fs-5 mb-1" {...props} />
        ),
        h3: ({ node, ...props }) => (
          <h3 className="md-heading md-h3 fs-5 mb-1" {...props} />
        ),
        h4: ({ node, ...props }) => (
          <h4 className="md-heading md-h4 fs-6 mb-1" {...props} />
        ),
        h5: ({ node, ...props }) => (
          <h5 className="md-heading md-h5 fs-6 mb-1" {...props} />
        ),
        h6: ({ node, ...props }) => (
          <h6 className="md-heading md-h6 fs-6 mb-1" {...props} />
        ),
        // Lists
        ul: ({ node, ...props }) => (
          <ul className="md-list md-list-unordered" {...props} />
        ),
        ol: ({ node, ...props }) => (
          <ol className="md-list md-list-ordered" {...props} />
        ),
        li: ({ node, ordered, ...props }) => (
          <li className="md-list-item" {...props} />
        ),
        // Links and images of a readme point to the web, only their text is shown
        a: ({ children }) => <span>{children}</span>,
        img: ({ alt }) => <span>{alt}</span>,
        // Blockquotes
        blockquote: ({ node, ...props }) => (
          <blockquote className="md-blockquote" {...props} />
        ),
        // Tables
        table: ({ node, ...props }) => (
          <div className="md-table-wrapper">
            <table className="md-table" {...props} />
          </div>
        ),
        thead: ({ node, ...props }) => (
          <thead className="md-table-head" {...props} />
        ),
        tbody: ({ node, ...props }) => (
          <tbody className="md-table-body" {...props} />
        ),
        tr: ({ node, ...props }) => (
          <tr className="md-table-row" {...props} />
        ),
        th: ({ node, ...props }) => (
          <th className="md-table-header-cell" {...props} />
        ),
        td: ({ node, ...props }) => (
          <td className="md-table-cell" {...props} />
        ),
        // Horizontal rule
        hr: ({ node, ...props }) => (
          <hr className="md-divider" {...props} />
        ),
        // Strong and emphasis
        strong: ({ node, ...props }) => (
          <strong className="md-strong" {...props} />
        ),
        em: ({ node, ...props }) => (
          <em className="md-emphasis" {...props} />
        )
      }}
    >
      {normalizeMarkdown(markDownContent)}
    </ReactMarkdown>
  )
}
