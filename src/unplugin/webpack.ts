import type { WebpackPluginInstance } from 'webpack'
import type { Options } from '../types'
import { createWebpackPlugin } from 'unplugin'
import { unpluginFactory } from './index.js'

const webpack: (options?: Options) => WebpackPluginInstance = createWebpackPlugin(unpluginFactory)
export default webpack
