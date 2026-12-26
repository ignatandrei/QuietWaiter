Feature: Social sharing metadata
  As a person sharing QuietWaiter
  I want complete page metadata and a sharing image
  So that links display correctly in search results and social media

  Scenario: The main page has canonical and social metadata
    Given the main page is open
    Then the page has the main page canonical URL
    And the page has the required Open Graph metadata
    And the page has the required Twitter Card metadata
    And the sharing image exists

  Scenario: The About page has canonical and social metadata
    Given the About page is open
    Then the page has the About page canonical URL
    And the page has the required Open Graph metadata
    And the page has the required Twitter Card metadata
    And the sharing image exists
