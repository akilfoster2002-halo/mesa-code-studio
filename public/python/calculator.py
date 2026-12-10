# My Calculator  /  Mi calculadora
# A line that starts with # is a comment. Python skips it.

# ---- The 6 functions  /  Las 6 funciones ----

def add(a, b):
    return a + b


def subtract(a, b):
    return a - b


def multiply(a, b):
    return a * b


def divide(a, b):
    return a / b


def exponent(a, b):              # 2 ** 3 means 2 * 2 * 2
    return a ** b


def sqrt(a):                     # square root: only 1 input
    return a ** 0.5              # the power 0.5 is the square root


# ---- The program  /  El programa ----

print("=== My Calculator ===")
name = input("What is your name? ")
print("Hi " + name + "! Let's do math.")
print("Signs: +  -  *  /  **  sqrt")

sign = input("Which sign? ")
num1 = float(input("First number: "))

if sign != "sqrt":               # sqrt does not need a second number
    num2 = float(input("Second number: "))

if sign == "+":
    print(add(num1, num2))

if sign == "-":
    print(subtract(num1, num2))

if sign == "*":
    print(multiply(num1, num2))

if sign == "/":
    print(divide(num1, num2))

if sign == "**":
    print(exponent(num1, num2))

if sign == "sqrt":
    print(sqrt(num1))

print("Bye, " + name + "!")
