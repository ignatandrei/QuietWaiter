module.exports = {
  default: {
    paths: ["src/tests/features/**/*.feature"],
    require: ["src/tests/steps/**/*.js"],
    format: [
      "progress",
      "json:src/tests/results/cucumber.json"
    ],
    publishQuiet: true
  }
};
