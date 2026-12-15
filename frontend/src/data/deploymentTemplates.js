export const terraformData = {
  aws: `provider "aws" {
        region = "us-west-2"  # Specify the desired region
      }
      
      resource "aws_vpc" "main" {
        cidr_block = "10.0.0.0/16"
      }
      
      resource "aws_subnet" "main" {
        vpc_id            = aws_vpc.main.id
        cidr_block        = "10.0.1.0/24"
        availability_zone = "us-west-2a"
      }
      
      resource "aws_instance" "vm_instance" {
        ami           = "ami-0c55b159cbfafe1f0"  # Replace with a valid AMI ID for your region
        instance_type = "t2.micro"               # Specify the VM size
        subnet_id     = aws_subnet.main.id
      
        tags = {
          Name = "MyAWSModelVM"
        }
      
        user_data = <<-EOF
                    #!/bin/bash
                    echo "Installing Docker..."
                    yum update -y
                    yum install docker -y
                    service docker start
                    usermod -a -G docker ec2-user
                    EOF
      }`,
  azure: `provider "azurerm" {
  features {}
}

resource "azurerm_resource_group" "main" {
  name     = "myResourceGroup"
  location = "eastus"
}

resource "azurerm_virtual_network" "vnet" {
  name                = "myVNet"
  address_space      = ["10.0.0.0/16"]
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
}

resource "azurerm_subnet" "main" {
  name                 = "mySubnet"
  resource_group_name  = azurerm_resource_group.main.name
  virtual_network_name = azurerm_virtual_network.vnet.name
  address_prefixes     = ["10.0.1.0/24"]
}

resource "azurerm_network_interface" "nic" {
  name                = "myNIC"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name

  ip_configuration {
    name                          = "myIPConfig"
    subnet_id                    = azurerm_subnet.main.id
    private_ip_address_allocation = "Dynamic"
  }
}

resource "azurerm_virtual_machine" "vm" {
  name                  = "myVM"
  location              = azurerm_resource_group.main.location
  resource_group_name   = azurerm_resource_group.main.name
  network_interface_ids = [azurerm_network_interface.nic.id]
  vm_size               = "Standard_DS1_v2"

  storage_os_disk {
    name              = "myOSDisk"
    caching           = "ReadWrite"
    create_option     = "FromImage"
  }

  os_profile {
    computer_name  = "hostname"
    admin_username = "azureuser"
    admin_password = "Password1234!"
  }

  os_profile_linux_config {
    disable_password_authentication = false
  }
}`,
  gcp: `provider "google" {
  project = "your-gcp-project-id"  # Replace with your GCP project ID
  region  = "us-central1"            # Specify the desired region
}

resource "google_compute_network" "vpc_network" {
  name = "terraform-network"
}

resource "google_compute_subnetwork" "subnetwork" {
  name          = "terraform-subnetwork"
  ip_cidr_range = "10.0.0.0/24"
  region        = "us-central1"
  network       = google_compute_network.vpc_network.name
}

resource "google_compute_instance" "vm_instance" {
  name         = "my-gcp-vm"
  machine_type = "n1-standard-1"  # Specify the VM size
  zone         = "us-central1-a"   # Specify the desired zone

  boot_disk {
    initialize_params {
      image = "debian-cloud/debian-10"  # Specify the OS image
    }
  }

  network_interface {
    network    = google_compute_network.vpc_network.name
    subnetwork = google_compute_subnetwork.subnetwork.name

    access_config {
      // Ephemeral IP
    }
  }

  metadata_startup_script = <<-EOF
    #!/bin/bash
    echo "Startup script running..."
    # Commands to run on startup, e.g., install Docker
    apt-get update
    apt-get install -y docker.io
    systemctl start docker
    systemctl enable docker
  EOF
}`,
};

export const yamlData = {
  aws: `trigger:
- main

pool:
  vmImage: 'ubuntu-latest'

parameters:
  - name: pipelineName
    type: string
    default: 'AWSModelDeploymentPipeline'

variables:
  containerRegistry: 'your-container-registry'  # Replace with your container registry
  imageName: 'model-image'
  modelPath: 'path/to/model.pkl'
  awsRegion: 'us-west-2'  # Specify the desired region
  awsAccessKeyId: '$(awsAccessKeyId)'  # AWS Access Key stored in pipeline secrets
  awsSecretAccessKey: '$(awsSecretAccessKey)'  # AWS Secret Key stored in pipeline secrets

stages:
- stage: Build
  jobs:
  - job: DockerizeModel
    steps:
    - script: |
        echo "Building Docker image..."
        docker build -t $(containerRegistry)/$(imageName) .
      displayName: 'Dockerize the model'

- stage: Deploy
  jobs:
  - job: DeployToAWS
    steps:
    - script: |
        echo "Configuring AWS CLI..."
        echo "[default]" > ~/.aws/config
        echo "aws_access_key_id = $(awsAccessKeyId)" >> ~/.aws/credentials
        echo "aws_secret_access_key = $(awsSecretAccessKey)" >> ~/.aws/credentials
      displayName: 'AWS CLI Configuration'

    - script: |
        echo "Initializing Terraform..."
        terraform init

        echo "Applying Terraform configuration..."
        terraform apply -auto-approve
      displayName: 'Deploy Infrastructure with Terraform'

    - script: |
        echo "Deploying Docker container to VM..."
        aws ec2-instance-connect send-ssh-public-key --instance-id $(awsInstanceId) --availability-zone us-west-2a --instance-os-user ec2-user --ssh-public-key file://~/.ssh/id_rsa.pub
        ssh -o StrictHostKeyChecking=no ec2-user@$(awsInstancePublicIp) "docker run -d $(containerRegistry)/$(imageName)"
      displayName: 'Deploy Docker Container'`,
  azure: `
trigger:
- main

pool:
  vmImage: 'ubuntu-latest'

parameters:
  - name: vmSize
    type: string
    default: 'Standard_DS1_v2'
  - name: region
    type: string
    default: 'eastus'
  - name: pipelineName
    type: string
    default: 'ModelDeploymentPipeline'
  - name: environment
    type: string
    default: 'UAT' # Options: UAT, Production, Both

variables:
  resourceGroupName: 'myResourceGroup'
  containerRegistry: 'myContainerRegistry'
  imageName: 'model-image'
  modelPath: 'path/to/model.pkl'

stages:
- stage: Build
  jobs:
  - job: DockerizeModel
    steps:
    - script: |
        echo "Building Docker image..."
        docker build -t $(containerRegistry)/$(imageName) .
      displayName: 'Dockerize the model'

- stage: Test
  jobs:
  - job: RunUnitTests
    steps:
    - script: |
        echo "Running unit tests..."
        # Assuming you have a test framework like pytest
        pip install pytest
        pytest tests/ > result.log
        cat result.log
        if grep -q "failed" result.log; then
          echo "Unit tests failed."
          exit 1
        else
          echo "Unit tests passed."
        fi
      displayName: 'Run Unit Tests'

- stage: Deploy
  jobs:
  - job: DeployToVM
    steps:
    - script: |
        echo "Logging into Azure..."
        az login --service-principal -u $(azureServicePrincipalId) -p $(azureServicePrincipalPassword) --tenant $(azureTenantId)
      displayName: 'Azure Login'

    - script: |
        echo "Initializing Terraform..."
        terraform init

        echo "Applying Terraform configuration..."
        terraform apply -auto-approve
      displayName: 'Deploy Infrastructure with Terraform'

    - script: |
        echo "Deploying Docker container to VM..."
        ssh azureuser@$(vmIp) "docker run -d $(containerRegistry)/$(imageName)"
      displayName: 'Deploy Docker Container'`,
  gcp: `trigger:
- main

pool:
  vmImage: 'ubuntu-latest'

parameters:
  - name: pipelineName
    type: string
    default: 'GCPModelDeploymentPipeline'

variables:
  containerRegistry: 'your-container-registry'  # Replace with your container registry
  imageName: 'model-image'
  modelPath: 'path/to/model.pkl'
  gcpProjectId: 'your-gcp-project-id'  # Replace with your GCP project ID
  serviceAccountKey: '$(serviceAccountKey)'  # Service Account key stored in pipeline secrets

stages:
- stage: Build
  jobs:
  - job: DockerizeModel
    steps:
    - script: |
        echo "Building Docker image..."
        docker build -t $(containerRegistry)/$(imageName) .
      displayName: 'Dockerize the model'

- stage: Deploy
  jobs:
  - job: DeployToGCP
    steps:
    - script: |
        echo "Authenticating to GCP..."
        echo "$(serviceAccountKey)" > "$(HOME)"/gcp-key.json
        gcloud auth activate-service-account --key-file="$(HOME)"/gcp-key.json
        gcloud config set project $(gcpProjectId)
      displayName: 'GCP Authentication'

    - script: |
        echo "Initializing Terraform..."
        terraform init

        echo "Applying Terraform configuration..."
        terraform apply -auto-approve
      displayName: 'Deploy Infrastructure with Terraform'

    - script: |
        echo "Deploying Docker container to VM..."
        gcloud compute ssh my-gcp-vm --zone us-central1-a --command "docker run -d $(containerRegistry)/$(imageName)"
      displayName: 'Deploy Docker Container'
`,
};

export const descriptionData = {
  aws: `The default YAML pipeline automates the process of building, testing, and deploying a machine learning model encapsulated in a Docker container to an AWS VM.
It consists of three stages: Build, which creates the Docker image; Test, which runs unit tests to ensure the model's functionality; and Deploy,
which provisions the necessary infrastructure using Terraform and deploys the Docker container.
You can setup the values of parameters and variables as per the requirement by clicking on "Check Current Pipeline" button on the next page.`,
  azure: `The default YAML pipeline automates the process of building, testing, and deploying a machine learning model encapsulated in a Docker container to an Azure VM.
It consists of three stages: Build, which creates the Docker image; Test, which runs unit tests to ensure the model's functionality; and Deploy,
which provisions the necessary infrastructure using Terraform and deploys the Docker container.
You can setup the values of parameters and variables as per the requirement by clicking on "Check Current Pipeline" button on the next page.`,
  gcp: `The default YAML pipeline automates the process of building, testing, and deploying a machine learning model encapsulated in a Docker container to an GCP VM.
It consists of three stages: Build, which creates the Docker image; Test, which runs unit tests to ensure the model's functionality; and Deploy,
which provisions the necessary infrastructure using Terraform and deploys the Docker container.
You can setup the values of parameters and variables as per the requirement by clicking on "Check Current Pipeline" button on the next page.
`,
};

export const regionData = {
  aws: [
    "us-east-1  - US East (N. Virginia)",
    "us-east-2  - US East (Ohio)",
    "us-west-1  - US West (N. California)",
    "us-west-2  - US West (Oregon)",
    "eu-west-1  - EU (Ireland)",
    "eu-central-1  - EU (Frankfurt)",
    "ap-northeast-1  - Asia Pacific (Tokyo)",
    "ap-northeast-2  - Asia Pacific (Seoul)",
    "ap-southeast-1  - Asia Pacific (Singapore)",
    "ap-southeast-2  - Asia Pacific (Sydney)",
    "ap-south-1  - Asia Pacific (Mumbai)",
    "sa-east-1  - South America (São Paulo)",
    "af-south-1  - Africa (Cape Town)",
    "ap-east-1  - Asia Pacific (Hong Kong)",
    "ap-south-2  - Asia Pacific (Hyderabad)",
  ],
  azure: [
    "East US (eastus)",
    "East US 2 (eastus2)",
    "South Central US (southcentralus)",
    " West US (westus)",
    "West US 2 (westus2)",
    "North Europe (northeurope)",
    "West Europe (westeurope)",
    "Southeast Asia (southeastasia)",
    "Australia East (australiaeast)",
    " Canada Central (canadacentral)",
    "Japan East (japaneast)",
    "Korea Central (koreacentral)",
    "India Central (centralindia)",
    "Germany West Central (germanywestcentral)",
    "Sweden Central (swedencentral)",
    "Norway East (norwayeast)",
    "UAE North (uaenorth)",
    "Brazil South (brazilsouth)",
  ],
  gcp: [
    "us - central1(Iowa)",
    "us - east1(South Carolina)",
    "us - east4(Northern Virginia)",
    "us - west1(Oregon)",
    "us - west2(Los Angeles)",
    "us - west3(Salt Lake City)",
    "us - west4(Las Vegas)",
    "europe - north1(Finland)",
    "europe - west1(Belgium)",
    "europe - west2(London)",
    "europe - west3(Frankfurt)",
    "europe - west4(Netherlands)",
    "asia - east1(Taiwan)",
    "asia - east2(Hong Kong)",
    "asia - northeast1(Tokyo)",
    "asia - northeast2(Osaka)",
    "asia - south1(Mumbai)",
    "asia - southeast1(Singapore)",
    "australia - southeast1(Sydney)",
  ],
};

export const vmSizeData = {
  gcp: [
    "e2-micro (1 vCPU, 1 GB RAM)",
    "e2-small (2 vCPU, 2 GB RAM)",
    "e2-medium (2 vCPU, 4 GB RAM)",
    "e2-standard-4 (4 vCPU, 16 GB RAM)",
    "e2-standard-8 (8 vCPU, 32 GB RAM)",
    "e2-standard-16 (16 vCPU, 64 GB RAM)",
    "n2-standard-2 (2 vCPU, 8 GB RAM)",
    "n2-standard-4 (4 vCPU, 16 GB RAM)",
    "n2-standard-8 (8 vCPU, 32 GB RAM)",
    "n2-standard-16 (16 vCPU, 64 GB RAM)",
    "n2-standard-32 (32 vCPU, 128 GB RAM)",
    "n2-standard-48 (48 vCPU, 192 GB RAM)",
    "n2-standard-64 (64 vCPU, 256 GB RAM)",
    "n2-standard-80 (80 vCPU, 320 GB RAM)",
  ],
  azure: [
    "Standard_D1_v2: 1 vCPU, 3.5 GB RAM",
    "Standard_D2_v2: 2 vCPU, 7 GB RAM",
    "Standard_D3_v2: 4 vCPU, 14 GB RAM",
    "Standard_D4_v2: 8 vCPU, 28 GB RAM",
    "Standard_D5_v2: 16 vCPU, 56 GB RAM",
    "Standard_E2_v3: 2 vCPU, 16 GB RAM",
    "Standard_E4_v3: 4 vCPU, 32 GB RAM",
    "Standard_E8_v3: 8 vCPU, 64 GB RAM",
    "Standard_E16_v3: 16 vCPU, 128 GB RAM",
    "Standard_E20_v3: 20 vCPU, 160 GB RAM",
  ],
  aws: [
    "t2.micro: 1 vCPU, 1 GB RAM",
    "t2.small: 1 vCPU, 2 GB RAM",
    "t2.medium: 2 vCPU, 4 GB RAM",
    "t3.micro: 2 vCPU, 1 GB RAM",
    "t3.small: 2 vCPU, 2 GB RAM",
    "t3.medium: 2 vCPU, 4 GB RAM",
    "m5.large: 2 vCPU, 8 GB RAM",
    "m5.xlarge: 4 vCPU, 16 GB RAM",
    " c5.large: 2 vCPU, 4 GB RAM",
    "c5.xlarge: 4 vCPU, 8 GB RAM",
    "c5.2xlarge: 8 vCPU, 16 GB RAM",
  ],
};
