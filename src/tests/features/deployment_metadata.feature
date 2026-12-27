Feature: Deployment metadata
  Deployment metadata identifies the running deployment and offers a user-triggered refresh.

  @desktop
  Scenario: Valid metadata updates the footer
    Given deployment metadata is valid with version "20261227094500"
    And the QuietWaiter app is open
    Then the footer version is "20261227094500"
    And the update available link is visible

  @desktop
  Scenario: Refresh link reloads once
    Given deployment metadata is valid with version "20261227094500"
    And the QuietWaiter app is open
    When I select the update available link
    Then the page reloads once

  @desktop
  Scenario: Deployment metadata fetch failure keeps the fallback
    Given deployment metadata fetch fails
    And the QuietWaiter app is open
    Then the footer shows an existing version fallback
    And the update available link is hidden

  @desktop
  Scenario: Invalid deployment metadata is ignored
    Given deployment metadata is invalid
    And the QuietWaiter app is open
    Then the footer shows an existing version fallback
    And the update available link is hidden

  @mobile
  Scenario: Metadata is checked after 24 elapsed hours
    Given deployment metadata is valid with version "20261227094500"
    And the QuietWaiter app is open
    When 24 elapsed hours pass
    Then deployment metadata has been fetched at least twice

  @desktop
  Scenario: Valid metadata updates the About footer
    Given deployment metadata is valid with version "20261227094500"
    When I open the About page
    Then the footer version is "20261227094500"
    And the update available link is visible

  @desktop
  Scenario: Valid metadata updates the 404 footer
    Given deployment metadata is valid with version "20261227094500"
    When I open the not-found page
    Then the footer version is "20261227094500"
    And the update available link is visible

  @desktop
  Scenario: Deployment JSON is not in the app shell
    Given deployment metadata is valid with version "20261227094500"
    And the QuietWaiter app is open
    Then the service worker app shell does not contain deployment JSON
