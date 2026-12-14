import { execFile } from 'child_process'
import { promisify } from 'util'
import { checkoutInputType, commitInputType } from '@remix-api'
import { offlineEnv } from '../lib/offlineEnv'

const execFileAsync = promisify(execFile)

const git = (args: string[], cwd?: string) => execFileAsync('git', args, { cwd, env: offlineEnv() })

const statusTransFormMatrix = (status: string) => {
  switch (status) {
  case '??':
    return [0, 2, 0]
  case 'A ':
    return [0, 2, 2]
  case 'R ':
    return [0, 2, 2]
  case 'M ':
    return [1, 2, 2]
  case 'MM':
    return [1, 2, 3]
  case ' M':
    return [1, 2, 1]
  case 'AD':
    return [0, 0, 3]
  case ' D':
    return [1, 0, 1]
  case 'D ':
    return [1, 0, 0]
  case 'AM':
    return [0, 2, 3]
  default:
    return [-1, -1, -1]
  }
}

export const gitProxy = {

  version: async () => {
    try {
      const result = await git(['--version'])
      return result.stdout
    } catch (error) {
      return false
    }
  },

  async checkout(path: string, input: checkoutInputType) {
    const { stdout, stderr } = await git(['checkout', ...(input.force ? ['-f'] : []), input.ref], path)
    return { stdout, stderr }
  },

  async commit(path: string, input: commitInputType) {
    const { name, email } = input.author || { name: '', email: '' }
    // without an author set in Remix, git uses the one of its own configuration
    const identity = name && email ? ['-c', `user.name=${name}`, '-c', `user.email=${email}`] : []
    const { stdout: commitStdout, stderr: commitStderr } = await git([...identity, 'commit', '-m', input.message], path)
    const { stdout, stderr } = await git(['rev-parse', 'HEAD'], path)
    return {
      stdout: commitStdout + '\n' + stdout,
      stderr: commitStderr + (stderr ? '\n' + stderr : ''),
      commitHash: stdout.trim()
    }
  },

  async init(path: string) {
    await git(['init', '--initial-branch=main'], path)
  },

  status: async (path: string) => {
    const result = await git(['status', '--porcelain', '-uall'], path)
    const files: any = []
    result.stdout.split('\n').forEach((line: string) => {
      // get the first two characters of the line
      const status = line.slice(0, 2)
      const file = line.split(' ').pop()

      if (status && file) {
        files.push([
          file,
          ...statusTransFormMatrix(status)
        ])
      }
    })
    // sort files by first column
    files.sort((a: any, b: any) => {
      if (a[0] < b[0]) {
        return -1
      }
      if (a[0] > b[0]) {
        return 1
      }
      return 0
    })

    return files
  }
}
