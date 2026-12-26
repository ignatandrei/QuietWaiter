Feature: QuietWaiter dining phrases
  As a diner
  I want a quiet, offline-friendly phrase helper
  So that restaurant staff understand my preferences

  @desktop
  Scenario: Display an initial English phrase
    Given the QuietWaiter app is open
    Then English is selected
    And the displayed phrase is an English phrase
    And phrase controls are enabled

  @desktop
  Scenario: Cycle through English phrases without immediate repeats
    Given the QuietWaiter app is open
    When I select Next phrase 9 times
    Then all 10 English phrases have been displayed
    When I select Next phrase once
    Then the displayed phrase differs from the previous phrase

  @mobile
  Scenario: Change language and remember it
    Given the QuietWaiter app is open
    When I select Romanian
    Then the displayed phrase is a Romanian phrase
    And Romanian is selected
    When I reload the app
    Then Romanian is selected
    And the displayed phrase is a Romanian phrase

  @desktop
  Scenario: Show loading while phrase data is pending
    Given phrase loading is delayed
    And the QuietWaiter app is open
    Then Loading phrases appears
    And language and phrase controls are disabled

  @desktop @no-service-worker
  Scenario: Retry when phrase data cannot load
    Given phrase loading fails
    And the QuietWaiter app is open
    Then the offline phrase error appears
    And a Retry control is available
    When phrase loading is restored
    And I select Retry
    Then the displayed phrase is an English phrase

  @mobile
  Scenario: Continue displaying the app while offline
    Given the QuietWaiter app is open
    And the service worker is ready
    When the browser is offline
    And I reload the app
    Then QuietWaiter is displayed
    And the displayed phrase is an English phrase

  @desktop
  Scenario: Provide installation icons while offline
    Given the QuietWaiter app is open
    And the service worker is ready
    When the browser is offline
    Then the installation icons and Apple touch icon are available
    When I select About
    Then the Apple touch icon is available

  @desktop
  Scenario: Open the About page and return
    Given the QuietWaiter app is open
    When I select About
    Then the About page is displayed
    And the About page has the phrase data download
    And the About page has the issue link
    And the About page email is rendered
    When I select Back to QuietWaiter
    Then QuietWaiter is displayed

  @mobile
  Scenario: Visit the About page for the first time while offline
    Given the QuietWaiter app is open
    And the service worker is ready
    When the browser is offline
    And I select About
    Then the About page is displayed
    And the About page email is rendered
    When I select Back to QuietWaiter
    Then QuietWaiter is displayed
    And the displayed phrase is an English phrase
