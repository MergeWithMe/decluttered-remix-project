import { app } from 'electron'
import fs from 'fs'
import path from 'path'

const configFile = path.join(app.getPath('userData'), 'config.json')

export const writeConfig = async (data: any) => {
  const config = await readConfig()
  try {
    fs.writeFileSync(configFile, JSON.stringify({ ...config, ...data }))
  } catch (e) {
    console.error('Can\'t write config file', e)
  }
}

export const readConfig = async () => {
  if (!fs.existsSync(configFile)) return {}
  try {
    return JSON.parse(fs.readFileSync(configFile, 'utf8'))
  } catch (e) {
    console.error('Can\'t read config file', e)
    return {}
  }
}
