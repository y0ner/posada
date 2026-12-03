import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

/**
 * Preset de PrimeNG para Posada ("Tablero de llaves").
 * Extiende Aura con paleta primaria latón, superficies cálidas en lino/nogal
 * y radios alineados con la maqueta aprobada, sin modo oscuro.
 */
export const PosadaPreset = definePreset(Aura, {
  primitive: {
    borderRadius: {
      none: '0',
      xs: '4px',
      sm: '6px',
      md: '8px',
      lg: '10px',
      xl: '12px'
    }
  },
  semantic: {
    transitionDuration: '140ms',
    focusRing: {
      width: '2px',
      style: 'solid',
      color: '#B88A3E',
      offset: '2px',
      shadow: 'none'
    },
    primary: {
      50: '#FBF4E6',
      100: '#F5E7C8',
      200: '#EBD39E',
      300: '#E4BD74',
      400: '#C89B4E',
      500: '#B88A3E',
      600: '#A2762E',
      700: '#8A6222',
      800: '#765318',
      900: '#583D11',
      950: '#3B270A'
    },
    formField: {
      paddingX: '11px',
      paddingY: '6px',
      sm: {
        fontSize: '0.875rem',
        paddingX: '9px',
        paddingY: '4px'
      },
      lg: {
        fontSize: '1rem',
        paddingX: '14px',
        paddingY: '9px'
      },
      borderRadius: '{border.radius.md}',
      focusRing: {
        width: '0',
        style: 'none',
        color: 'transparent',
        offset: '0',
        shadow: '0 0 0 3px rgba(184, 138, 62, 0.24)'
      }
    },
    content: {
      borderRadius: '{border.radius.xl}'
    },
    overlay: {
      select: {
        borderRadius: '{border.radius.md}',
        shadow: '0 8px 22px rgba(33, 27, 23, 0.14)'
      },
      popover: {
        borderRadius: '{border.radius.md}',
        padding: '12px',
        shadow: '0 8px 22px rgba(33, 27, 23, 0.14)'
      },
      modal: {
        borderRadius: '{border.radius.xl}',
        padding: '20px',
        shadow: '0 8px 22px rgba(33, 27, 23, 0.14)'
      }
    },
    colorScheme: {
      light: {
        surface: {
          0: '#FFFFFF',
          50: '#FAF8F3',
          100: '#F4F1EA',
          200: '#E2DDD3',
          300: '#CCC4B6',
          400: '#A89F92',
          500: '#8A8580',
          600: '#5C534B',
          700: '#3A2A21',
          800: '#2C1F18',
          900: '#211B17',
          950: '#181310'
        },
        primary: {
          color: '{primary.500}',
          contrastColor: '#211B17',
          hoverColor: '{primary.400}',
          activeColor: '{primary.600}'
        },
        highlight: {
          background: '#FBF4E6',
          focusBackground: '#F5E7C8',
          color: '#211B17',
          focusColor: '#211B17'
        },
        mask: {
          background: 'rgba(33, 27, 23, 0.45)',
          color: '{surface.100}'
        },
        formField: {
          background: '{surface.0}',
          disabledBackground: '#EAE4D8',
          filledBackground: '{surface.50}',
          filledHoverBackground: '{surface.50}',
          filledFocusBackground: '{surface.50}',
          borderColor: '{surface.300}',
          hoverBorderColor: '{surface.700}',
          focusBorderColor: '{primary.500}',
          invalidBorderColor: '#B1462E',
          color: '{surface.900}',
          disabledColor: '{surface.600}',
          placeholderColor: '{surface.600}',
          invalidPlaceholderColor: '#963721',
          iconColor: '{surface.600}',
          shadow: '0 1px 2px rgba(33, 27, 23, 0.05)'
        },
        text: {
          color: '{surface.900}',
          hoverColor: '{surface.950}',
          mutedColor: '{surface.600}',
          hoverMutedColor: '{surface.700}'
        },
        content: {
          background: '{surface.0}',
          hoverBackground: '#FAF7F0',
          borderColor: '{surface.200}',
          color: '{surface.900}',
          hoverColor: '{surface.900}'
        },
        overlay: {
          select: {
            background: '{surface.0}',
            borderColor: '{surface.300}',
            color: '{surface.900}'
          },
          popover: {
            background: '{surface.0}',
            borderColor: '{surface.200}',
            color: '{surface.900}'
          },
          modal: {
            background: '{surface.0}',
            borderColor: '{surface.200}',
            color: '{surface.900}'
          }
        },
        list: {
          option: {
            focusBackground: '#FAF7F0',
            selectedBackground: '#FBF4E6',
            selectedFocusBackground: '#F5E7C8',
            color: '{surface.900}',
            focusColor: '{surface.900}',
            selectedColor: '{surface.900}',
            selectedFocusColor: '{surface.900}'
          }
        }
      }
    }
  },
  components: {
    button: {
      root: {
        borderRadius: '{border.radius.md}',
        label: {
          fontWeight: '600'
        }
      },
      colorScheme: {
        light: {
          root: {
            primary: {
              background: '#B88A3E',
              hoverBackground: '#C89B4E',
              activeBackground: '#A2762E',
              borderColor: '#A2762E',
              hoverBorderColor: '#A2762E',
              activeBorderColor: '#8A6222',
              color: '#211B17',
              hoverColor: '#211B17',
              activeColor: '#211B17'
            },
            secondary: {
              background: '#FFFFFF',
              hoverBackground: '#FAF8F3',
              activeBackground: '#F4F1EA',
              borderColor: '#CCC4B6',
              hoverBorderColor: '#3A2A21',
              activeBorderColor: '#3A2A21',
              color: '#211B17',
              hoverColor: '#211B17',
              activeColor: '#211B17'
            },
            danger: {
              background: '#B1462E',
              hoverBackground: '#983923',
              activeBackground: '#842F1C',
              borderColor: '#933621',
              hoverBorderColor: '#842F1C',
              activeBorderColor: '#732717',
              color: '#FFFFFF',
              hoverColor: '#FFFFFF',
              activeColor: '#FFFFFF'
            },
            contrast: {
              background: '#3A2A21',
              hoverBackground: '#2C1F18',
              activeBackground: '#211B17',
              borderColor: '#2C1F18',
              hoverBorderColor: '#211B17',
              activeBorderColor: '#211B17',
              color: '#FFFFFF',
              hoverColor: '#FFFFFF',
              activeColor: '#FFFFFF'
            }
          }
        }
      }
    },
    datatable: {
      headerCell: {
        padding: '8px 10px'
      },
      bodyCell: {
        padding: '6px 10px'
      },
      colorScheme: {
        light: {
          headerCell: {
            background: '#FAF8F3',
            color: '#5C534B',
            borderColor: '#CCC4B6'
          },
          bodyCell: {
            borderColor: '#E2DDD3'
          },
          row: {
            hoverBackground: '#FAF7F0',
            stripedBackground: '#FAF8F3'
          }
        }
      }
    },
    dialog: {
      root: {
        borderRadius: '{border.radius.xl}'
      },
      title: {
        fontWeight: '600'
      }
    },
    toast: {
      root: {
        borderRadius: '{border.radius.md}'
      },
      colorScheme: {
        light: {
          info: {
            background: '#EAF1F6',
            borderColor: '#214963',
            color: '#214963',
            detailColor: '#211B17'
          },
          success: {
            background: '#EFF4EC',
            borderColor: '#5F7F4E',
            color: '#3D5530',
            detailColor: '#211B17'
          },
          warn: {
            background: '#FBF3E2',
            borderColor: '#D9B675',
            color: '#765318',
            detailColor: '#211B17'
          },
          error: {
            background: '#FCECE8',
            borderColor: '#B1462E',
            color: '#963721',
            detailColor: '#211B17'
          }
        }
      }
    }
  }
});
