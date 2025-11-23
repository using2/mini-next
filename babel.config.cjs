module.exports = {
  presets:
  [[ "@babel/preset-env", {targets: {esmodules: false}, modules: false} ]],
  plugins: [[
    "@babel/plugin-transform-react-jsx",
    {pragma: "createElement", pragmaFrag: "Fragment"}
  ]]
};
