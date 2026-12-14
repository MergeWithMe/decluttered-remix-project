import React, { useContext } from 'react'
import { TemplateExplorer } from './template-explorer'
import { TopCards } from './topCards'
import { TemplateExplorerContext } from '../../context/template-explorer-context'
import { NotFound } from './notfound'

export function TemplateExplorerBody() {
  const { selectedTag, allTags, handleTagClick, clearFilter, dedupedTemplates, state } = useContext(TemplateExplorerContext)

  return (
    <section className="tem-body">
      <TopCards />
      {(dedupedTemplates.length === 0) ? <NotFound /> : (
        <div className="tem-template-section">
          <div className="d-flex flex-column gap-1">
            <label data-id="templateExplorerBodyLabel" className="tem-list-title">
              {state.manageCategory === 'Template' ? 'Workspace Templates' : 'File Templates'}
            </label>
            {state.manageCategory === 'Files' && (
              <label htmlFor="templateExplorerBodySubheading" className="tem-list-subtitle">
                Choose a template to add files to your current workspace
              </label>
            )}
          </div>
          {state.manageCategory === 'Template' && (
            <div data-id="templateExplorerBodyTags" className="d-flex flex-wrap align-items-center gap-2">
              <span
                className={`template-tag ${!selectedTag ? 'template-tag--active' : ''}`}
                onClick={() => {
                  clearFilter()
                }}
              >
                All
              </span>
              {[...allTags].reverse().map((tag) => (
                <span
                  key={tag}
                  className={`template-tag ${selectedTag === tag ? 'template-tag--active' : ''}`}
                  onClick={() => {
                    handleTagClick(tag)
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
          <TemplateExplorer />
        </div>
      )}
    </section>
  )
}
