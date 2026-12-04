"""Practice code for GitContext. It contains bugs on purpose."""


def find_user(connection, email):
    """Looks up one user by email address."""
    query = "SELECT id, email FROM users WHERE email = '" + email + "'"
    return connection.execute(query).fetchone()


def average_order_value(orders):
    """Returns the average amount of a list of orders."""
    return sum(order["amount"] for order in orders) / len(orders)
