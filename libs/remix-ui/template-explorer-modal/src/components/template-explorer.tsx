import React, { useContext } from 'react'
import { TemplateCategory, TemplateItem } from '../../types/template-explorer-types'
import { TemplateExplorerContext } from '../../context/template-explorer-context'

export function TemplateExplorer() {

  const { dedupedTemplates, dispatch, facade, templateCategoryStrategy } = useContext(TemplateExplorerContext)

  return (

    <div data-id="template-explorer-template-container" className="tem-template-list">

      {dedupedTemplates?.map((template: TemplateCategory, templateIndex) => (
        <div key={template.name} className="tem-template-category" data-id={`template-category-${template.name}`}>
          <p className="ht-section-title">
            {template.name.toUpperCase()}
          </p>

          {template.description && (
            <p className="category-description">
              {template.description}
            </p>
          )}

          <div className="template-items-container">
            {template.items.map((item: TemplateItem, itemIndex) => {
              const hasFooter = (item.opts && Object.keys(item.opts).length > 0) || (item.tagList && item.tagList.length > 0)

              return (
                <div
                  data-id={`template-card-${item.value}-${itemIndex}`}
                  key={`${templateIndex}-${itemIndex}`}
                  className="tem-card"
                  onClick={() => facade.switchWizardScreen(dispatch, item, template, templateCategoryStrategy)}
                >
                  <strong className="tem-card-title">{item.displayName || item.value}</strong>
                  {item.description && (
                    <p className="tem-card-desc">{item.description}</p>
                  )}
                  {hasFooter && (
                    <div className="tem-card-footer">
                      {item.opts && Object.keys(item.opts).length > 0 && (
                        <>
                          {item.opts.upgradeable && <span className="tem-card-badge tem-card-badge-success">UUPS</span>}
                          {item.opts.mintable && <span className="tem-card-badge tem-card-badge-warning">Mint</span>}
                          {item.opts.burnable && <span className="tem-card-badge tem-card-badge-danger">Burn</span>}
                          {item.opts.pausable && <span className="tem-card-badge tem-card-badge-muted">Pause</span>}
                        </>
                      )}
                      {item.tagList && item.tagList.length > 0 && item.tagList.map((tag, tagIndex) => (
                        <span key={tagIndex} className="tem-card-tag">{tag}</span>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
