/* eslint-disable @nrwl/nx/enforce-module-boundaries */
import React, { createContext, useContext, useEffect, useMemo, useReducer, useState } from 'react'
import { TemplateCategory, TemplateExplorerContextType, TemplateExplorerWizardAction, TemplateItem } from '../types/template-explorer-types'
import { initialState, templateExplorerReducer } from '../reducers/template-explorer-reducer'
import { templatesRepository } from '../src/utils/helpers'
import { AppContext } from '@remix-ui/app'
import { TemplateExplorerModalPlugin } from 'apps/remix-ide/src/app/plugins/template-explorer-modal'
import { RemixUiTemplateExplorerModal } from 'libs/remix-ui/template-explorer-modal/src/lib/remix-ui-template-explorer-modal'
import { TemplateExplorerModalFacade } from '../src/utils/workspaceUtils'
import { TemplateCategoryStrategy } from '../stategies/templateCategoryStrategy'

export const TemplateExplorerContext = createContext<TemplateExplorerContextType>({} as any)

export const TemplateExplorerProvider = (props: { plugin: TemplateExplorerModalPlugin, fileMode: boolean }) => {
  const [state, dispatch] = useReducer(templateExplorerReducer, initialState)
  const [theme, setTheme] = useState<any>(null)
  const appContext = useContext(AppContext)
  const { plugin, fileMode } = props
  const facade = new TemplateExplorerModalFacade(plugin, appContext, dispatch, state)
  const templateCategoryStrategy = new TemplateCategoryStrategy()
  useEffect(() => {
    const checkTheme = async () => {
      if (theme === null) {
        const currentTheme = await plugin.call('theme', 'currentTheme')
        setTheme(currentTheme)
      }
    }
    dispatch({ type: TemplateExplorerWizardAction.SET_TEMPLATE_REPOSITORY, payload: templatesRepository })
    checkTheme()
  }, [])

  useEffect(() => {
    plugin.on('theme', 'themeChanged', (theme: any) => {
      setTheme(theme)
    })
  }, [state.wizardStep])

  useEffect(() => {
    facade.setManageCategory(fileMode ? 'Files' : 'Template')
  }, [fileMode])

  const generateUniqueWorkspaceName = async (name: string) => {
    try {
      const workspace = await plugin.call('filePanel', 'workspaceExists', name)
      if (!workspace) {
        return name
      } else {
        const uniqueName = await plugin.call('filePanel', 'getAvailableWorkspaceName', name) as string
        return uniqueName
      }
    } catch (error) {
      console.error(error)
    }
  }

  const setSearchTerm = (term: string) => {
    dispatch({ type: TemplateExplorerWizardAction.SET_SEARCH_TERM, payload: term })
  }

  const allTags = useMemo((): string[] => {
    const tags: string[] = []

    if (state.templateRepository && Array.isArray(state.templateRepository)) {
      state.templateRepository.forEach((template: any) => {
        if (template && template.items && Array.isArray(template.items)) {
          template.items.forEach((item: any) => {
            if (item && item.tagList && Array.isArray(item.tagList)) {
              item.tagList.forEach((tag: string) => {
                if (typeof tag === 'string' && !tags.includes(tag)) {
                  tags.push(tag)
                }
              })
            }
          })
        }
      })
    }

    return tags.sort()
  }, [])

  const filteredTemplates = useMemo((): TemplateCategory[] => {
    const repo = (state.templateRepository as TemplateCategory[]) || []
    if (!Array.isArray(repo)) return []

    const searchTerm = (state.searchTerm || '').trim().toLowerCase()
    const selectedTag = state.selectedTag

    return repo
      .map((template: TemplateCategory) => ({
        ...template,
        items: (template.items || []).filter((item: TemplateItem) => {
          // Filter by search term - check multiple fields
          let matchesSearch = !searchTerm
          if (searchTerm) {
            // Check item fields
            const itemDisplayName = (item.displayName || '').toLowerCase()
            const itemValue = (item.value || '').toLowerCase()
            const itemDescription = (item.description || '').toLowerCase()
            const itemTags = (item.tagList || []).map(tag => tag.toLowerCase()).join(' ')

            // Check category fields
            const categoryName = (template.name || '').toLowerCase()
            const categoryDescription = (template.description || '').toLowerCase()

            // Search across all fields
            matchesSearch =
              itemDisplayName.includes(searchTerm) ||
              itemValue.includes(searchTerm) ||
              itemDescription.includes(searchTerm) ||
              itemTags.includes(searchTerm) ||
              categoryName.includes(searchTerm) ||
              categoryDescription.includes(searchTerm)
          }

          // Filter by selected tag
          const matchesTag = !selectedTag ||
            (item.tagList && item.tagList.includes(selectedTag))

          return matchesSearch && matchesTag
        })
      }))
      .filter((template: TemplateCategory) =>
        template && template.items && template.items.length > 0
      )
  }, [state.selectedTag, state.searchTerm, state.templateRepository])

  // The same template can be listed with different options, only its first entry is shown
  const dedupedTemplates = useMemo((): TemplateCategory[] => {
    const seen = new Set<string>()

    return filteredTemplates
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          if (seen.has(item.value)) return false
          seen.add(item.value)
          return true
        })
      }))
      .filter((group) => group.items.length > 0)
  }, [filteredTemplates])

  const handleTagClick = (tag: string) => {
    dispatch({ type: TemplateExplorerWizardAction.SET_SELECTED_TAG, payload: state.selectedTag === tag ? null : tag })
  }

  const clearFilter = () => {
    dispatch({ type: TemplateExplorerWizardAction.SET_SELECTED_TAG, payload: null })
  }

  const contextValue = { templateRepository: state.templateRepository, selectedTag: state.selectedTag, dedupedTemplates, handleTagClick, clearFilter, allTags, plugin, setSearchTerm, dispatch, state, theme, facade, templateCategoryStrategy, generateUniqueWorkspaceName, fileMode }

  return (
    <TemplateExplorerContext.Provider value={contextValue}>
      <RemixUiTemplateExplorerModal
        appState={appContext.appState}
        dispatch={appContext.appStateDispatch}
      />
    </TemplateExplorerContext.Provider>
  )
}
