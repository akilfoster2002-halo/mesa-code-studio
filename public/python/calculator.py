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
    if b == 0:
        return "Error: you can't divide by 0"
    else:
        return a / b


def exponent(a, b):              # 2 ** 3 means 2 * 2 * 2
    return a ** b


def sqrt(a):                     # square root: only 1 input
    if a < 0:
        return "Error: no square root of a negative number"
    else:
        return a ** 0.5          # the power 0.5 is the square root


# ---- The program  /  El programa ----

print("=== My Calculator ===")
name = input("What is your name? ")
print("Hi " + name + "! Let's do math.")
print("Signs: +  -  *  /  **  sqrt")

sign = input("Which sign? ")
num1 = float(input("First number: "))

if sign == "sqrt":               # sqrt does not need a second number
    answer = sqrt(num1)
else:
    num2 = float(input("Second number: "))
    if sign == "+":
        answer = add(num1, num2)
    elif sign == "-":
        answer = subtract(num1, num2)
    elif sign == "*":
        answer = multiply(num1, num2)
    elif sign == "/":
        answer = divide(num1, num2)
    elif sign == "**":
        answer = exponent(num1, num2)
    else:
        answer = "Error: I don't know that sign"

print("Answer: " + str(answer))
print("Bye, " + name + "!")
