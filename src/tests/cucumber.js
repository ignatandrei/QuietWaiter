module.exports = {
  default: {
    paths: ["tests/features/**/*.feature"],
    require: ["tests/steps/**/*.js"],
    format: [
      "progress",
      "json:tests/results/cucumber.json"
    ],
    publishQuiet: true
  }
};
