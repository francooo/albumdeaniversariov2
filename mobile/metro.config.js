// O app importa código da versão web (../src: cliente da API, planos, formatação, paginação do livro).
// O Metro precisa observar essa pasta; os pacotes continuam vindo só de mobile/node_modules.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const shared = path.resolve(__dirname, '../src');

config.watchFolders = [...(config.watchFolders ?? []), shared];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];

module.exports = config;
